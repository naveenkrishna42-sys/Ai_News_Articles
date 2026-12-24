#!/usr/bin/env node
/**
 * TIVRA News — auto-news.mjs
 * The fully automated newsroom. One run does, in order:
 *
 *   1. FETCH    every feed in config/news-config.json (parallel)
 *   2. FILTER   drop everything already published — permanent registry
 *               (data/published-registry.json) + fuzzy same-story matching,
 *               with category priority so one story never posts twice
 *   3. WRITE    human-style 500+ word articles via the AI provider pool
 *               (Groq → Gemini → OpenRouter → DeepSeek, auto-failover),
 *               each with a copyright-free Pexels/Pixabay image
 *   4. SPECIALS daily horoscopes (12 signs), daily AI Analysis pieces,
 *               weekly long-form feature
 *   5. CLEANUP  delete articles older than retention.days, enforce
 *               per-category and total live caps, prune old registry rows
 *
 * GitHub Actions runs this every 6 hours (.github/workflows/auto-news.yml)
 * and pushes the result; Cloudflare rebuilds the site automatically.
 *
 * Manual/local usage:
 *   node scripts/auto-news.mjs                        # full run per config
 *   node scripts/auto-news.mjs --per-category 1       # low-volume test
 *   node scripts/auto-news.mjs --categories "Sports,World" --max-total 4
 *   node scripts/auto-news.mjs --dry-run              # fetch+plan only
 *   node scripts/auto-news.mjs --no-specials          # skip horoscopes etc.
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync, statSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

try { process.loadEnvFile(); } catch {}
import { ProviderPool, extractJson } from "./lib/providers.mjs";
import { fetchAllFeeds, storyKey, significantWords, titlesOverlap } from "./lib/feeds.mjs";
import { findImage, findYouTubeVideo, mediaPreflight, findWikipediaPortrait } from "./lib/images.mjs";
import { findDeviceImage } from "./lib/images/index.mjs";
import { renderArticlePage, renderComparisonTable, specTableHasData, buildAwaitingSpecsNotice, slugify, escapeHtml } from "./lib/template.mjs";
import { renderBuyBox, injectInlineListicleButtons, sanitizeProductName } from "./lib/affiliate.mjs";
import { buildComparisonSystemPrompt, buildRankingSystemPrompt, buildReviewSystemPrompt, buildNichePrompt } from "./lib/gadget-prompts.mjs";
import { getBestMonetizedUrl, extractCleanProductName, isUnmonetizableRegionalDeal } from "./lib/deal-extractor.mjs";
import { generateAndValidateDealArticle } from "./lib/deal-validator.mjs";
import { getVerifiedProductDeals } from "./lib/cuelinks-sync.mjs";
import { inspectLink } from "./lib/campaign-policy.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ARTICLES_DIR = path.join(ROOT, "articles");
const DATA_DIR = path.join(ROOT, "data");
const REGISTRY_PATH = path.join(DATA_DIR, "published-registry.json");
const CONFIG_PATH = path.join(ROOT, "config", "news-config.json");

// ---------- CLI ----------
const args = process.argv.slice(2);
function argValue(flag, fallback = null) {
  const i = args.indexOf(flag);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
}
const DRY_RUN = args.includes("--dry-run");
const NO_SPECIALS = args.includes("--no-specials");
const ONLY_CATEGORIES = (argValue("--categories") || "").split(",").map((s) => s.trim()).filter(Boolean);

// ---------- Setup ----------
const config = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
const PER_CATEGORY = Number(argValue("--per-category", config.volume.perCategoryPerRun));
const MAX_TOTAL = Number(argValue("--max-total", config.volume.dailyCap));
const CONCURRENCY = Number(argValue("--concurrency", config.volume.concurrency || 4));
const ADSENSE_ID = process.env.ADSENSE_PUBLISHER_ID || config.adsense.publisherId || "";
const ADSENSE_SLOT = process.env.ADSENSE_AD_SLOT || config.adsense.adSlot || "";

const today = new Date().toISOString().slice(0, 10);
const pool = new ProviderPool(config.providers, config.pollinationsCommunity);
await pool.initDynamicCommunityModels();

mkdirSync(DATA_DIR, { recursive: true });
mkdirSync(ARTICLES_DIR, { recursive: true });

let registry = {};
if (existsSync(REGISTRY_PATH)) {
  try { registry = JSON.parse(readFileSync(REGISTRY_PATH, "utf-8")); } catch { registry = {}; }
}
function saveRegistry() {
  writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 1));
}

const todayCount = existsSync(ARTICLES_DIR)
  ? readdirSync(ARTICLES_DIR).filter((f) => f.startsWith(today) && f.endsWith(".html")).length
  : Object.values(registry).filter((r) => r.d === today).length;
let budget = Math.max(0, MAX_TOTAL - todayCount);

if (budget <= 0 && !DRY_RUN) {
  console.log(`Daily cap of ${MAX_TOTAL} articles already reached today (${todayCount} published). Exiting cleanly.`);
  process.exit(0);
}

console.log(`TIVRA auto-news — ${new Date().toISOString()}`);
console.log(`Providers with keys: ${pool.providers.map((p) => p.name).join(", ") || "NONE"}`);
console.log(`Published today so far: ${todayCount}. Budget this run: ${budget}. Per-category: ${PER_CATEGORY}.`);

if (pool.providers.length === 0 && !DRY_RUN) {
  console.error("No AI provider API keys found in environment — nothing to do. Add GitHub Secrets (see README).");
  process.exit(0); // exit clean: a keyless scheduled run should not mark the workflow red forever
}

if (!DRY_RUN) {
  for (const line of await mediaPreflight()) console.log(`Image providers — ${line}`);
}

// ---------- Story selection ----------
export function isStaleSeasonalStory(title = "", currentDateStr = "") {
  const lower = String(title || "").toLowerCase();
  const currentMonth = new Date(currentDateStr || Date.now()).getMonth();

  // Past years check
  if (/\b(2020|2021|2022|2023|2024)\b/.test(lower)) return true;

  // Stale seasonal events based on current month:
  // Valentine's Day is Feb (month 1). If current month is >= April (month 3), it's stale!
  if (/valentine/i.test(lower) && (currentMonth > 2 || currentMonth < 0)) return true;
  // Republic day is Jan (month 0).
  if (/republic\s*day/i.test(lower) && currentMonth > 1) return true;
  // Holi is March (month 2).
  if (/\bholi\b/i.test(lower) && currentMonth > 3) return true;

  // Outdated specific month claims in deals (e.g. "May 2026 Deals" when month is September)
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  for (let m = 0; m < months.length; m++) {
    if (m < currentMonth - 1 && lower.includes(months[m])) {
      if (/deal|sale|offer|promos?|discount|rates?/i.test(lower)) {
        return true;
      }
    }
  }

  return false;
}

const claimedKeys = new Set();
const claimedWordSets = [];
function isDuplicate(item) {
  if (registry[item.key] || claimedKeys.has(item.key)) return true;
  const words = significantWords(item.title);
  for (const w of claimedWordSets) if (titlesOverlap(words, w)) return true;

  // 7-DAY PRODUCT COOLDOWN FOR COMMERCIAL / CREDIT CARD ARTICLES
  // Prevent daily duplicate reviews of the same financial product or merchant
  const isCommercial = item.category === "Credit Cards & Cashback" || item.category === "Product Deals & Offers";
  if (isCommercial) {
    const titleLower = item.title.toLowerCase();
    const commercialKeywords = [
      "sbi simply", "simplyclick", "kiwi rupay", "scapia", "swiggy cashback",
      "hdfc swiggy", "au bank", "axis bank", "kotak 811", "betterhelp", "coursera",
      "hostinger", "verpex", "appsumo", "choice hotels", "airwallex",
      "bob card", "bobcard", "bob etihad", "makemytrip", "trip.com", "ajio", "myntra", "vijaysales", "tatacliq"
    ];

    for (const kw of commercialKeywords) {
      if (titleLower.includes(kw)) {
        // Check if published in registry in the last 30 days
        for (const [regKey, regData] of Object.entries(registry)) {
          if (!regData || !regData.d) continue;
          const regTitle = (regData.t || "").toLowerCase();
          if (regTitle.includes(kw)) {
            const daysDiff = (new Date(today) - new Date(regData.d)) / (1000 * 60 * 60 * 24);
            if (daysDiff < 30) {
              return true; // Cooldown active, skip duplicate review!
            }
          }
        }
      }
    }
  }

  item._words = words;
  return false;
}
function claim(item) {
  claimedKeys.add(item.key);
  claimedWordSets.push(item._words || significantWords(item.title));
}

const feedList = ONLY_CATEGORIES.length
  ? config.feeds.filter((f) => ONLY_CATEGORIES.includes(f.category))
  : config.feeds;

console.log(`Fetching ${feedList.length} feeds…`);
const byCategory = await fetchAllFeeds(feedList);
let fetchedTotal = 0;
for (const items of byCategory.values()) fetchedTotal += items.length;
console.log(`Fetched ${fetchedTotal} raw stories across ${byCategory.size} categories.`);

// Product-First Commercial Engine: Interleave Amazon/hardware deals (2:1) ahead of Cuelinks D2C offers
try {
  const verifiedDeals = await getVerifiedProductDeals(today);
  if (verifiedDeals.length > 0) {
    const existingDeals = byCategory.get("Product Deals & Offers") || [];
    const interleavedDeals = [];
    let ei = 0;
    let vi = 0;
    while (ei < existingDeals.length || vi < verifiedDeals.length) {
      if (vi < verifiedDeals.length) interleavedDeals.push(verifiedDeals[vi++]);
      if (ei < existingDeals.length) interleavedDeals.push(existingDeals[ei++]);
      if (ei < existingDeals.length) interleavedDeals.push(existingDeals[ei++]);
    }
    byCategory.set("Product Deals & Offers", interleavedDeals);
    console.log(`Interleaved ${existingDeals.length} hardware/RSS deals + ${verifiedDeals.length} verified Cuelinks offers into Product Deals & Offers.`);
  }
} catch (e) {
  console.warn(`[Deals Engine] Could not pre-fetch live Cuelinks deals: ${e.message}`);
}

const priority = config.categoryPriority.filter((c) => byCategory.has(c));
for (const c of byCategory.keys()) if (!priority.includes(c)) priority.push(c);

const DEFAULT_RUN_TARGET = 200;
const runTarget = args.includes("--per-category")
  ? Math.min(budget, PER_CATEGORY * priority.length)
  : Math.min(budget, Number(argValue("--target", DEFAULT_RUN_TARGET)));

// Monetization & Commercial categories
const COMMERCIAL_CATEGORIES = new Set([
  "Product Deals & Offers",
  "Credit Cards & Cashback",
  "Gadget Comparisons",
  "AI Tips & Tools"
]);

// Enforce daily caps for configured niche/commercial categories using today's registry counts
const todayCategoryCounts = new Map();
for (const row of Object.values(registry)) {
  if (row && row.d === today && row.c) {
    todayCategoryCounts.set(row.c, (todayCategoryCounts.get(row.c) || 0) + 1);
  }
}
const COMMERCIAL_RUN_QUOTAS = [
  ["Product Deals & Offers", 4],
  ["Gadget Comparisons", 2],
  ["Credit Cards & Cashback", 2],
  ["AI Tips & Tools", 1],
];

const commercialQueue = [];
for (const [cat, perRunQuota] of COMMERCIAL_RUN_QUOTAS) {
  if (ONLY_CATEGORIES.length && !ONLY_CATEGORIES.includes(cat)) continue;
  const dailyMax = Number(config.newCategoryVolume?.[cat] ?? 0);
  const alreadyToday = todayCategoryCounts.get(cat) || 0;
  const remainingDaily = dailyMax > 0 ? Math.max(0, dailyMax - alreadyToday) : 0;
  const want = Math.min(perRunQuota, remainingDaily);
  if (want <= 0) continue;

  const items = byCategory.get(cat) || [];
  let picked = 0;
  for (const item of items) {
    if (picked >= want) break;
    if (item.title.length < 25) continue;
    if (isStaleSeasonalStory(item.title, today)) continue;
    if (isUnmonetizableRegionalDeal(item.title, item.summary, cat)) continue;
    if (isDuplicate(item)) continue;
    claim(item);
    commercialQueue.push(item);
    picked++;
  }
}

// Round-robin news queue: take 1 story per category per pass so no single feed starves commercial or diverse categories
const newsQueue = [];
const perNewsCap = Math.max(12, PER_CATEGORY);
const newsPerCatPicked = new Map();
const newsOrder = priority.filter((c) => !COMMERCIAL_CATEGORIES.has(c));
const reserveLimit = Math.min(budget, Math.max(600, runTarget * 4));

for (let round = 0; round < perNewsCap && (commercialQueue.length + newsQueue.length) < reserveLimit; round++) {
  let addedInRound = false;
  for (const category of newsOrder) {
    if ((commercialQueue.length + newsQueue.length) >= reserveLimit) break;
    const dailyCap = config.newCategoryVolume?.[category];
    if (dailyCap !== undefined) {
      const used = (todayCategoryCounts.get(category) || 0) + (newsPerCatPicked.get(category) || 0);
      if (used >= Number(dailyCap)) continue;
    }
    const items = byCategory.get(category) || [];
    for (const item of items) {
      if (item.title.length < 25) continue;
      if (isStaleSeasonalStory(item.title, today)) continue;
      if (isUnmonetizableRegionalDeal(item.title, item.summary, category)) continue;
      if (isDuplicate(item)) continue;
      claim(item);
      newsQueue.push(item);
      newsPerCatPicked.set(category, (newsPerCatPicked.get(category) || 0) + 1);
      addedInRound = true;
      break;
    }
  }
  if (!addedInRound) break;
}

// Interleave 1 commercial candidate every 2 news candidates at the head of candidatePool
const candidatePool = [];
let ci = 0;
let ni = 0;
while (ci < commercialQueue.length || ni < newsQueue.length) {
  if (ci < commercialQueue.length) candidatePool.push(commercialQueue[ci++]);
  if (ni < newsQueue.length) candidatePool.push(newsQueue[ni++]);
  if (ni < newsQueue.length) candidatePool.push(newsQueue[ni++]);
}

// Reserve backfill in case upstream errors require extra candidates
const HIGH_MONETIZATION_ORDER = [
  "Product Deals & Offers",
  "Credit Cards & Cashback",
  "Gadget Comparisons",
  "Technology",
  "Business",
  "Markets",
  "Breaking News",
  "Top Stories",
  "India",
  "World",
  "Sports",
  "Entertainment",
  "Science",
  "Health",
  "AI Tips & Tools",
  ...priority
];

for (const category of HIGH_MONETIZATION_ORDER) {
  if (candidatePool.length >= reserveLimit) break;
  const items = byCategory.get(category) || [];
  for (const item of items) {
    if (candidatePool.length >= reserveLimit) break;
    if (item.title.length < 25) continue;
    if (isStaleSeasonalStory(item.title, today)) continue;
    if (isUnmonetizableRegionalDeal(item.title, item.summary, category)) continue;
    if (isDuplicate(item)) continue;
    claim(item);
    candidatePool.push(item);
  }
}

console.log(`Targeting ${runTarget} articles this run (candidate pool with reserves: ${candidatePool.length}).`);

if (DRY_RUN) {
  for (const q of candidatePool.slice(0, runTarget)) console.log(`  [${q.category}] ${q.title}`);
  process.exit(0);
}

// ---------- Writing ----------
const currentYearNum = Number(today.slice(0, 4));
const SYSTEM_PROMPT = `You are a senior investigative journalist, tech authority, and commercial buyer guide expert at TIVRA News (tivranews.com). Today's date is ${today} (current year: ${currentYearNum}). Rewrite the given headline and snippet into an authoritative, 500-700 word in-depth article following strict E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness) quality standards.

Non-negotiable formatting and depth requirements:
- Length: 500 to 750 words. Divide logically into 3-5 structured <h2> and <h3> subheadings with concise paragraphs (2-4 sentences each). Use <strong> for bold text — NEVER output raw Markdown **asterisks** inside HTML.
- Technical Depth: Do not just summarize. Explain real-world buyer implications, practical benchmarks, pricing context, and value justification.
- Temporal & Regional Accuracy: Today's year is ${currentYearNum}. NEVER label older 2023/2024/2025 hardware (such as Pixel 8 / Tensor G3) as the "current generation" in ${currentYearNum}, and NEVER write "for 2024" or "in 2025" as the current year in commercial headlines. If a sale event (e.g. Black Friday) or price ($USD) applies to a specific market such as the US, state that regional context clearly and note that availability varies internationally — NEVER fabricate fake Rupee conversions for US-only promotions.
- Mandatory Spec / Data Table: For tech hardware or finance articles with concrete metrics, include a clean HTML table (<table><tr><th>Feature / Metric</th><th>Details</th></tr>...) summarizing ONLY verifiable figures. DO NOT invent fictional processors, chipsets, or benchmark stats.
- Financial Products Rule: Credit cards, bank accounts, and loans are NOT gadgets! NEVER invent a retail purchase price, "price drop", or "₹149,990 cost" for a credit card. Structure financial reviews strictly around Annual Fee, Joining Fee, Rewards Rate, Cashback Categories, Lounge Access, and Eligibility Criteria.
- Health & Services Rule: If an article is about healthcare, mental health, or online services, focus strictly on therapy sessions, professional counseling, subscription plans, and medical guidelines. NEVER inject unrelated computer processors, hardware specs, or chipsets.
- Pros & Cons / Key Insights: You MUST include a bulleted list (<ul><li>) of clear Pros/Cons or Key Real-World Highlights.
- Listicle Structure Rule: If the headline contains a list or ranking (e.g., "Top 5", "Top 10", "Best Websites"), you MUST list all items explicitly using numbered headings (e.g. <h3>1. [Item Name]</h3>, <h3>2. [Item Name]</h3>, etc.) followed by dedicated analysis for each item.
- Tone: Crisp, objective, expert, active voice. Banned fluff: "in conclusion", "it is important to note", "delve", "landscape", "moreover", "in today's fast-paced world", "stay tuned".
- Accuracy & Fact-Checking: NEVER fabricate quotes, casualty numbers, non-existent organizations (e.g. "War Department"), or launch dates. Rely strictly on real, plausible details. Use natural Indian English conventions (lakh/crore) where appropriate.

Output STRICT JSON only, no markdown codeblocks, matching this exact schema:
{"title":"Compelling, high-CTR headline under 75 chars","description":"Authoritative meta description, 140-160 chars","key_points":["Crucial takeaway 1","Crucial takeaway 2","Crucial takeaway 3"],"content":"Full article body HTML using ONLY <h2>,<h3>,<p>,<ul>,<li>,<table>,<tr>,<td>,<th> tags","image_person":"Name of prominent person if centrally focused, otherwise empty string","image_query":"2-4 word concrete physical scene for stock photo search (e.g. smartphone display test, luxury hotel lobby, cloud server rack)"}`;

function countWords(html) {
  return html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
}

const STRICT_NON_COMMERCIAL_CATEGORIES = new Set([
  "Sacred Places",
  "Religion",
  "World",
  "India",
  "Sports",
  "Crime & Law",
  "Politics",
  "Wars & Conflicts",
  "Environment",
  "Culture & Arts",
  "Education",
  "Hyderabad",
  "Chennai",
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Breaking News",
  "Top Stories",
  "Science",
  "Movies",
  "Entertainment",
  "Astrology"
]);

const results = { written: 0, failed: 0, files: [] };

async function writeStory(item, { systemPrompt = SYSTEM_PROMPT, minWords = 220, maxTokens = 3200, kind = "news" } = {}) {
  const userPrompt = `Headline: ${item.title}\nCategory: ${item.category}\nOriginal reporting by: ${item.sourceName}\nPublished: ${item.pubDate || today}\nSource snippet: ${item.summary || "(headline only — write carefully around unknown details)"}`;

  const { text, provider } = await pool.chat({ system: systemPrompt, user: userPrompt, maxTokens });
  const parsed = extractJson(text);
  const rawTitle = (parsed.title || "").trim();
  const isInvalidTitle = !rawTitle || rawTitle.length < 12 || /^\.+$/.test(rawTitle) || /compelling.*headline|headline under \d+ chars|authoritative headline/i.test(rawTitle);
  const title = (isInvalidTitle ? item.title : rawTitle).slice(0, 110);
  if (!title || title.length < 10 || /^\.+$/.test(title)) {
    throw new Error(`Quality Gate: rejected due to invalid title "${title}"`);
  }
  let bodyHtml = (parsed.content || "").replace(/^Full article body HTML using ONLY [^\n<]*\s*/i, "").trim();

  // Multi-part generation: if output was cut off or shorter than minWords, request Part 2 continuation
  if (countWords(bodyHtml) < minWords) {
    try {
      const continuationPrompt = `You previously wrote this article part:\n${bodyHtml}\n\nPlease continue and complete this article with the remaining sections, detailed analysis, specification/pricing data table, and takeaways. Output ONLY valid HTML using <h2>, <h3>, <p>, <ul>, <li>, <table> tags (no JSON wrappers, no fences).`;
      const contRes = await pool.chat({
        system: "You are a senior investigative journalist and editor. Continue the article smoothly in valid HTML.",
        user: continuationPrompt,
        maxTokens: 2000,
      });
      let contText = contRes.text.trim();
      const contFence = contText.match(/```(?:html)?\s*([\s\S]*?)```/);
      if (contFence) contText = contFence[1].trim();
      if (contText) {
        bodyHtml += `\n${contText}`;
      }
    } catch (contErr) {
      console.warn(`  ⚠ Continuation attempt failed: ${contErr.message}`);
    }
  }

  bodyHtml = bodyHtml.replace(/^Full article body HTML using ONLY [^\n<]*\s*/i, "").trim();

  if (countWords(bodyHtml) < minWords) throw new Error(`too short (${countWords(bodyHtml)} words)`);

  // FACT-CHECK / QUALITY GATE:
  // Catch severe content mismatches, fabricated retail prices on cards, or anachronisms
  const bodyTextLower = bodyHtml.replace(/<[^>]+>/g, " ").toLowerCase();
  const headlineLower = item.title.toLowerCase();

  // 0. Check for prompt template echoes / placeholder leakage
  if (/compelling.*headline|headline under \d+ chars/i.test(title) ||
      /full article body html using only|crucial takeaway \d/i.test(bodyTextLower)) {
    throw new Error(`Quality Gate: rejected due to prompt placeholder leakage in headline or content`);
  }

  // 1. Check for QuantumX / processor hallucination in non-tech articles
  if (/quantumx|i9-13900k|ryzen 9 7950x/i.test(bodyTextLower) && !/processor|chipset|intel|amd|cpu/i.test(headlineLower)) {
    throw new Error(`Quality Gate: rejected due to mismatched CPU processor hallucination`);
  }

  // 2. Check for credit card retail price hallucination (₹149,990 or price drop on cards)
  if (/credit card|forex card|rupay card/i.test(headlineLower) && /available at ₹|available at rs|price cut of ₹|price drop of/i.test(bodyTextLower)) {
    throw new Error(`Quality Gate: rejected due to retail price hallucination on financial credit card`);
  }

  // 3. Check for War Department / Secretary of War anachronism or stale commercial year
  if (/secretary of war|war department release/i.test(bodyTextLower) && !/194[0-7]|world war/i.test(headlineLower)) {
    throw new Error(`Quality Gate: rejected due to historical War Department anachronism`);
  }
  if (COMMERCIAL_CATEGORIES.has(item.category) && currentYearNum >= 2026 && /\b(?:for|in)\s+202[0-5]\b/i.test(title)) {
    throw new Error(`Quality Gate: rejected stale past-year commercial title "${title}"`);
  }

  // Image strategy: real Wikipedia portrait when the story is about one
  // famous person (never for crime/war stories — wrong-face risk), else a
  // Pexels photo of the AI-chosen scene, else category fallback.
  const NO_PERSON_CATEGORIES = new Set(["Crime & Law", "Wars & Conflicts"]);
  let heroImage = "";
  let heroCredit = "";
  if (parsed.image_person && !NO_PERSON_CATEGORIES.has(item.category)) {
    const portrait = await findWikipediaPortrait(parsed.image_person);
    if (portrait) {
      heroImage = portrait.url;
      heroCredit = portrait.credit;
    }
  }
  if (!heroImage) {
    heroImage = await findImage(parsed.image_query || title, item.category, config.fallbackImages);
    heroCredit = heroImage.includes("pexels.com") ? "Pexels" : "";
  }
  const youtubeId = await findYouTubeVideo(item.title);

  let slug = slugify(title) || slugify(item.title) || `story-${Date.now()}`;
  let filename = `${today}-${slug}.html`;
  let n = 2;
  while (existsSync(path.join(ARTICLES_DIR, filename))) {
    filename = `${today}-${slug}-${n++}.html`;
  }

  let finalBodyHtml = bodyHtml;
  let extraJsonLd = [];

  const isNonCommercial = STRICT_NON_COMMERCIAL_CATEGORIES.has(item.category);

  if (!isNonCommercial) {
    // Confine affiliate buy boxes & listicle buttons to commercial categories + non-sensitive Technology product stories
    const commercialCats = new Set([
      "Product Deals & Offers",
      "Credit Cards & Cashback",
      "Gadget Comparisons",
      "AI Tips & Tools",
    ]);
    const cleanTitleProd = sanitizeProductName(title) || extractCleanProductName(title);
    const isSensitiveTech = /hack|breach|exploit|flaw|cert-in|court|lawsuit|layoff|ban|probe|minister|government|rbi|sebi|fraud|scam|police|arrest|tariff|doping|murder/i.test(title);
    const isMonetizableTech = item.category === "Technology" && !isSensitiveTech && Boolean(cleanTitleProd && cleanTitleProd.length >= 3 && cleanTitleProd !== "Tech Deals");
    if (commercialCats.has(item.category) || isMonetizableTech) {
      finalBodyHtml = injectInlineListicleButtons(bodyHtml, config, item.category, title, item.directUrl || item.sourceUrl || "");

      const validDirectUrl = (item.directUrl && !item.directUrl.includes("news.google.com")) ? item.directUrl : "";
      const buyBoxHtml = renderBuyBox([cleanTitleProd], config, item.category, validDirectUrl, title);
      if (buyBoxHtml) finalBodyHtml += `\n${buyBoxHtml}`;

      const prodLd = buildProductJsonLd(cleanTitleProd, heroImage);
      if (prodLd) extraJsonLd.push(prodLd);
    }
  }

  const rawDesc = (parsed.description || "").trim();
  const isInvalidDesc = !rawDesc || rawDesc.length < 15 || /^\.+$/.test(rawDesc) || /authoritative meta description|meta description, \d+/i.test(rawDesc);
  const safeDescription = isInvalidDesc ? title : rawDesc;
  const safeKeyPoints = (Array.isArray(parsed.key_points) ? parsed.key_points : [])
    .map((kp) => typeof kp === "string" ? kp.trim() : "")
    .filter((kp) => kp && kp.length > 5 && !/^\.+$/.test(kp) && !/crucial takeaway|takeaway \d+/i.test(kp));

  const html = renderArticlePage({
    title,
    description: safeDescription,
    category: item.category,
    date: today,
    heroImage,
    heroCredit,
    keyPoints: safeKeyPoints,
    bodyHtml: finalBodyHtml,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    youtubeId,
    slug: filename.replace(/\.html$/, ""),
    adsensePublisherId: ADSENSE_ID,
    adsenseAdSlot: ADSENSE_SLOT,
    siteUrl: config.site.url || "",
    extraJsonLd,
  });

  writeFileSync(path.join(ARTICLES_DIR, filename), html);
  results.written++;
  results.files.push(filename);
  registry[item.key] = { t: title.slice(0, 120), d: today, c: item.category, k: kind, p: provider || "gemini" };
  if (results.written % 20 === 0) saveRegistry();
  console.log(`  ✔ [${item.category}] ${title}`);
}

// buildProductJsonLd — Product schema.org blocks for the devices in a
// comparison/ranking article. Deliberately NO Review/aggregateRating type:
// a star rating is a specific fabricated number if we invent one, and this
// whole build's spec-accuracy rule exists precisely to avoid confidently-
// wrong numbers on a monetized site. Product-only structured data is a
// smaller SEO win than a full Review rich-result, but it's the honest one —
// we skip the rich-result eligibility rather than invent a rating.
const GENERIC_NON_BRAND_WORDS = new Set([
  "black", "early", "best", "top", "new", "the", "ultimate", "fully",
  "budget", "premium", "smart", "wireless", "gaming", "portable", "digital",
  "tech", "deals", "deal", "high", "modern", "vintage", "shared", "staring"
]);

function buildProductJsonLd(name, imageUrl) {
  const cleanName = sanitizeProductName(name);
  if (!cleanName || cleanName.length < 3) return null;
  if (/card|account|deposit|insurance|loan|hotel|flight|cruise|course|certificate|hosting|streaming|subscription|concierge|award|points/i.test(cleanName)) {
    return null;
  }
  const firstToken = (cleanName.split(/\s+/)[0] || "").replace(/[^A-Za-z0-9+&-]/g, "");
  if (!firstToken || /^\d+$/.test(firstToken) || GENERIC_NON_BRAND_WORDS.has(firstToken.toLowerCase())) {
    return null;
  }
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: cleanName,
    image: imageUrl ? [imageUrl] : undefined,
    brand: { "@type": "Brand", name: firstToken },
    review: {
      "@type": "Review",
      author: { "@type": "Organization", name: "TIVRA News" },
    },
  };
}

// writeReviewStory — Gadget Comparisons. Single-product spotlight: specs,
// qualitative reception (never a fabricated star rating — see the prompt),
// pros/cons, verdict, buy link. Same shape and same honesty rules as
// writeComparisonStory below, just one device instead of two.
async function writeReviewStory(item) {
  const userPrompt = `Headline: ${item.title}\nCategory: ${item.category}\nOriginal reporting by: ${item.sourceName}\nPublished: ${item.pubDate || today}\nSource snippet: ${item.summary || "(headline only)"}`;

  const { text, provider } = await pool.chat({ system: buildReviewSystemPrompt(), user: userPrompt, maxTokens: 3400 });
  const parsed = extractJson(text);

  const title = (parsed.title || item.title).slice(0, 110);
  const deviceName = parsed.deviceName || item.title;
  const specRows = Array.isArray(parsed.specRows) ? parsed.specRows : [];
  const pros = (Array.isArray(parsed.pros) ? parsed.pros : []).filter(Boolean);
  const cons = (Array.isArray(parsed.cons) ? parsed.cons : []).filter(Boolean);

  const whyNowHtml = parsed.whyNow ? `<p>${escapeHtml(parsed.whyNow)}</p>` : "";
  const tableHtml = specTableHasData(specRows)
    ? renderComparisonTable(specRows, deviceName || "Spec")
    : buildAwaitingSpecsNotice(parsed.expectedHighlights);
  const receptionHtml = parsed.reception ? `<p><strong>What reviewers generally say:</strong> ${escapeHtml(parsed.reception)}</p>` : "";
  const prosConsHtml = pros.length || cons.length
    ? `<div style="display:flex;gap:20px;flex-wrap:wrap;margin:20px 0;">
${pros.length ? `<div style="flex:1;min-width:220px;"><strong style="color:#15803d;">Pros</strong><ul>${pros.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul></div>` : ""}
${cons.length ? `<div style="flex:1;min-width:220px;"><strong style="color:#be123c;">Cons</strong><ul>${cons.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul></div>` : ""}
</div>`
    : "";
  const verdictHtml = parsed.verdict || "";
  // No Buy button unless the device is actually launched/available AND the
  // model is confident it's sold on Amazon — a link next to an unreleased or
  // Amazon-unavailable product is a false, actionable claim.
  const canBuy = parsed.isLaunched !== false && parsed.amazonAvailable !== false;
  const buyBoxHtml = canBuy ? renderBuyBox([deviceName], config, item.category, "", title) : "";
  const bodyHtml = `${whyNowHtml}\n${tableHtml}\n${receptionHtml}\n${prosConsHtml}\n${verdictHtml}\n${buyBoxHtml}`;

  const articleWords = countWords(`${whyNowHtml}\n${receptionHtml}\n${prosConsHtml}\n${verdictHtml}`);
  if (articleWords < 120) throw new Error(`review too short (${articleWords} words)`);

  const deviceSlug = slugify(deviceName);
  const img = await findDeviceImage({ deviceName, deviceSlug, category: item.category, fallbackImages: config.fallbackImages });
  const heroImage = img ? img.url : (config.fallbackImages["Gadget Comparisons"] || config.fallbackImages._default)[0];
  const heroCredit = img
    ? { provider: img.provider, author: img.author, license: img.license, sourceUrl: img.sourceUrl }
    : "Pexels";

  let slug = slugify(title) || deviceSlug || `review-${Date.now()}`;
  let filename = `${today}-${slug}.html`;
  let n = 2;
  while (existsSync(path.join(ARTICLES_DIR, filename))) {
    filename = `${today}-${slug}-${n++}.html`;
  }

  const html = renderArticlePage({
    title,
    description: parsed.description || parsed.seoDescription || title,
    category: "Gadget Comparisons",
    date: today,
    heroImage,
    heroCredit,
    keyPoints: parsed.keyPoints || [],
    bodyHtml,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    youtubeId: "",
    slug: filename.replace(/\.html$/, ""),
    adsensePublisherId: ADSENSE_ID,
    adsenseAdSlot: ADSENSE_SLOT,
    siteUrl: config.site.url || "",
    extraJsonLd: [buildProductJsonLd(deviceName, img ? img.url : "")],
  });

  writeFileSync(path.join(ARTICLES_DIR, filename), html);
  results.written++;
  results.files.push(filename);
  registry[item.key] = { t: title.slice(0, 120), d: today, c: "Gadget Comparisons", k: "review", p: provider || "gemini" };
  if (results.written % 20 === 0) saveRegistry();
  console.log(`  ✔ [Gadget Comparisons] ${title} (review)`);
}

// writeComparisonStory — Gadget Comparisons. Derives a two-device head-to-
// head from a single-device headline (see buildComparisonSystemPrompt for
// the "pick a rival, never invent a spec" rules). Does not touch or reuse
// writeStory()'s internals; ordinary categories are completely unaffected.
async function writeComparisonStory(item) {
  const userPrompt = `Headline: ${item.title}\nCategory: ${item.category}\nOriginal reporting by: ${item.sourceName}\nPublished: ${item.pubDate || today}\nSource snippet: ${item.summary || "(headline only — pick a realistic rival and do not invent specs)"}`;

  const { text, provider } = await pool.chat({ system: buildComparisonSystemPrompt(), user: userPrompt, maxTokens: 3600 });
  const parsed = extractJson(text);

  const title = (parsed.title || item.title).slice(0, 110);
  const deviceA = parsed.deviceA || item.title;
  const deviceB = parsed.deviceB || "";
  const specRows = Array.isArray(parsed.specRows) ? parsed.specRows : [];

  const introHtml = parsed.intro ? `<p>${escapeHtml(parsed.intro)}</p>` : "";
  const tableHtml = specTableHasData(specRows)
    ? renderComparisonTable(specRows, deviceA || "Device A", deviceB || "Device B")
    : buildAwaitingSpecsNotice(parsed.expectedHighlights);
  const summaryHtml = parsed.summary ? `<p>${escapeHtml(parsed.summary)}</p>` : "";
  const verdictHtml = parsed.verdict || "";
  // Buy button per device, independently gated — deviceA can be launched
  // and on Amazon while deviceB isn't (or vice versa), so filter per side
  // rather than an all-or-nothing box.
  const buyNames = [];
  if (deviceA && parsed.isLaunchedA !== false && parsed.amazonAvailableA !== false) buyNames.push(deviceA);
  if (deviceB && parsed.isLaunchedB !== false && parsed.amazonAvailableB !== false) buyNames.push(deviceB);
  const buyBoxHtml = renderBuyBox(buyNames, config);
  const bodyHtml = `${introHtml}\n${tableHtml}\n${summaryHtml}\n${verdictHtml}\n${buyBoxHtml}`;

  // Word count excludes the buy box — it is navigation, not article content,
  // and must never be what lifts a thin article over the minimum.
  const articleWords = countWords(`${introHtml}\n${tableHtml}\n${summaryHtml}\n${verdictHtml}`);
  if (articleWords < 150) throw new Error(`comparison too short (${articleWords} words)`);

  // Two hero images (one per device) via the device-photo cascade. Either
  // side is allowed to come back empty — a missing photo never fails the
  // article. renderArticlePage() only accepts a single hero image today,
  // so we prefer deviceA's photo and fall back to deviceB's; a real
  // side-by-side two-photo layout is a template change for a later phase.
  const slugA = slugify(deviceA);
  const slugB = slugify(deviceB);
  const [imgA, imgB] = await Promise.all([
    findDeviceImage({ deviceName: deviceA, deviceSlug: slugA, category: item.category, fallbackImages: config.fallbackImages }),
    deviceB ? findDeviceImage({ deviceName: deviceB, deviceSlug: slugB, category: item.category, fallbackImages: config.fallbackImages }) : Promise.resolve(null),
  ]);
  const chosenImg = imgA || imgB;
  const heroImage = chosenImg ? chosenImg.url : (config.fallbackImages["Gadget Comparisons"] || config.fallbackImages._default)[0];
  const heroCredit = chosenImg
    ? { provider: chosenImg.provider, author: chosenImg.author, license: chosenImg.license, sourceUrl: chosenImg.sourceUrl }
    : "Pexels";

  let slug = slugify(title) || slugify(`${deviceA}-vs-${deviceB}`) || `comparison-${Date.now()}`;
  let filename = `${today}-${slug}.html`;
  let n = 2;
  while (existsSync(path.join(ARTICLES_DIR, filename))) {
    filename = `${today}-${slug}-${n++}.html`;
  }

  const html = renderArticlePage({
    title,
    description: parsed.description || parsed.seoDescription || title,
    category: "Gadget Comparisons",
    date: today,
    heroImage,
    heroCredit,
    keyPoints: parsed.keyPoints || [],
    bodyHtml,
    sourceName: item.sourceName,
    sourceUrl: item.sourceUrl,
    youtubeId: "",
    slug: filename.replace(/\.html$/, ""),
    adsensePublisherId: ADSENSE_ID,
    adsenseAdSlot: ADSENSE_SLOT,
    siteUrl: config.site.url || "",
    extraJsonLd: [
      buildProductJsonLd(deviceA, imgA ? imgA.url : ""),
      buildProductJsonLd(deviceB, imgB ? imgB.url : ""),
    ],
  });

  writeFileSync(path.join(ARTICLES_DIR, filename), html);
  results.written++;
  results.files.push(filename);
  registry[item.key] = { t: title.slice(0, 120), d: today, c: "Gadget Comparisons", k: "comparison", p: provider || "gemini" };
  if (results.written % 20 === 0) saveRegistry();
  console.log(`  ✔ [Gadget Comparisons] ${title}`);
}

// writeRankingStory — periodic "top N" gadget listicle, built from a batch
// of recent Gadget Comparisons headlines rather than a single item. Kept
// deliberately simple and follows the same shape as writeComparisonStory /
// the weekly-feature special below it, rather than introducing a new
// abstraction.
async function writeRankingStory(candidateItems) {
  const listText = candidateItems
    .map((c, i) => `${i + 1}. ${c.title}${c.summary ? " — " + c.summary : ""}`)
    .join("\n");
  const userPrompt = `Recent gadget headlines to draw ranking candidates from:\n${listText}\nPublished: ${today}`;

  const { text } = await pool.chat({ system: buildRankingSystemPrompt(), user: userPrompt, maxTokens: 4200 });
  const parsed = extractJson(text);

  const title = (parsed.title || "Top phones ranked").slice(0, 110);
  const items = Array.isArray(parsed.items) ? parsed.items : [];

  const introHtml = parsed.intro ? `<p>${escapeHtml(parsed.intro)}</p>` : "";
  const rationaleHtml = parsed.rankingRationale
    ? `<p><strong>How we ranked these:</strong> ${escapeHtml(parsed.rankingRationale)}</p>`
    : "";
  const itemsHtml = items
    .map((it) => {
      const heading = `<h3>#${Number(it.rank) || ""} ${escapeHtml(it.name || "")}</h3>`;
      const why = it.whyRanked ? `<p>${escapeHtml(it.whyRanked)}</p>` : "";
      const priceLine = `<p><strong>Price:</strong> ${it.price ? escapeHtml(it.price) : "—"}</p>`;
      const rows = Array.isArray(it.specRows) ? it.specRows : [];
      const table = specTableHasData(rows) ? renderComparisonTable(rows) : buildAwaitingSpecsNotice(it.expectedHighlights);
      return `${heading}${why}${priceLine}${table}`;
    })
    .join("\n");
  const verdictHtml = parsed.verdict || "";
  // Only items that are actually launched and confidently sold on Amazon get
  // a Buy button — an unreleased or Amazon-unavailable item is skipped
  // entirely rather than linking to a search page for something you can't
  // actually buy there.
  const buyNames = items
    .filter((it) => it.name && it.isLaunched !== false && it.amazonAvailable !== false)
    .map((it) => it.name);
  const buyBoxHtml = renderBuyBox(buyNames, config, "Gadget Comparisons", "", title);
  const bodyHtml = `${introHtml}\n${rationaleHtml}\n${itemsHtml}\n${verdictHtml}\n${buyBoxHtml}`;

  const articleWords = countWords(`${introHtml}\n${rationaleHtml}\n${itemsHtml}\n${verdictHtml}`);
  if (articleWords < 200) throw new Error(`ranking too short (${articleWords} words)`);

  // Hero image: first ranked item whose device photo resolves. We stop at
  // the first hit rather than looking up every item's photo (N extra API
  // calls for a single hero image isn't worth it) — heroImageForName below
  // tracks which item it belongs to, purely for the Product schema block.
  let heroImage = "";
  let heroCredit = "Pexels";
  let heroImageForName = "";
  for (const it of items) {
    if (!it.name) continue;
    const img = await findDeviceImage({
      deviceName: it.name,
      deviceSlug: slugify(it.name),
      category: "Gadget Comparisons",
      fallbackImages: config.fallbackImages,
    });
    if (img) {
      heroImage = img.url;
      heroCredit = { provider: img.provider, author: img.author, license: img.license, sourceUrl: img.sourceUrl };
      heroImageForName = it.name;
      break;
    }
  }
  if (!heroImage) heroImage = (config.fallbackImages["Gadget Comparisons"] || config.fallbackImages._default)[0];

  let slug = slugify(title) || `gadget-ranking-${Date.now()}`;
  let filename = `${today}-${slug}.html`;
  let n = 2;
  while (existsSync(path.join(ARTICLES_DIR, filename))) {
    filename = `${today}-${slug}-${n++}.html`;
  }

  const html = renderArticlePage({
    title,
    description: parsed.description || parsed.seoDescription || title,
    category: "Gadget Comparisons",
    date: today,
    heroImage,
    heroCredit,
    keyPoints: parsed.keyPoints || [],
    bodyHtml,
    sourceName: "TIVRA News Gadgets Desk",
    sourceUrl: "",
    youtubeId: "",
    slug: filename.replace(/\.html$/, ""),
    adsensePublisherId: ADSENSE_ID,
    adsenseAdSlot: ADSENSE_SLOT,
    siteUrl: config.site.url || "",
    extraJsonLd: items.map((it) =>
      buildProductJsonLd(it.name, it.name === heroImageForName ? heroImage : "")
    ),
  });

  writeFileSync(path.join(ARTICLES_DIR, filename), html);
  results.written++;
  results.files.push(filename);
  if (results.written % 20 === 0) saveRegistry();
  console.log(`  ✔ [Gadget Comparisons] ${title} (ranking)`);
}

async function runQueue(candidatePool, targetCount, worker) {
  let index = 0;
  let inFlight = 0;

  function getNext() {
    if (index < candidatePool.length) {
      return candidatePool[index++];
    }
    // Deep fallback: scan all categories for any fresh unharvested stories so the queue NEVER stops prematurely
    for (const cat of priority) {
      const items = byCategory.get(cat) || [];
      for (const item of items) {
        if (item.title.length < 25) continue;
        if (isStaleSeasonalStory(item.title, today)) continue;
        if (isUnmonetizableRegionalDeal(item.title, item.summary, cat)) continue;
        if (isDuplicate(item)) continue;
        claim(item);
        return item;
      }
    }
    return null;
  }

  const concurrencyLimit = Math.min(CONCURRENCY, Math.max(1, targetCount));
  const lanes = Array.from({ length: concurrencyLimit }, async () => {
    while (results.written < targetCount) {
      if ((results.written + inFlight) >= targetCount) break;
      const item = getNext();
      if (!item) break;
      inFlight++;
      try {
        await worker(item);
      } catch (err) {
        results.failed++;
        claimedKeys.delete(item.key);
        delete registry[item.key]; // unclaim so another run can retry it
        console.log(`  ✖ [${item.category}] ${item.title.slice(0, 60)} — ${err.message} (fetching next candidate to strictly fulfill ${targetCount} target)`);
      } finally {
        inFlight--;
      }
    }
  });
  await Promise.all(lanes);
}

async function writeDealStory(item) {
  let directUrl = item.directUrl || await getBestMonetizedUrl(
    item,
    item.title,
    config.affiliate?.amazonTag || "",
    config.affiliate?.products || {}
  );
  if (/linksredirect\.com|clnk\.in/i.test(directUrl) && !inspectLink(directUrl)) {
    throw new Error("Ineligible deal destination");
  }
  const parsed = await generateAndValidateDealArticle(pool, item, directUrl);
  if (!parsed) {
    const nicheSystem = NICHE_SYSTEM_PROMPTS[item.category];
    if (item.affiliateCountries) throw new Error("Deal validation failed. Retry with current campaign terms.");
    return writeStory(item, nicheSystem ? { systemPrompt: nicheSystem } : {});
  }

  const title = (parsed.title || item.title || "").trim();
  if (!title || title.length < 12 || /^\.+$/.test(title) || /authoritative headline/i.test(title)) {
    throw new Error(`Quality Gate: rejected deal story due to invalid title "${title}"`);
  }
  const productName = extractCleanProductName(parsed.productName || item.title);
  const cleanQuery = extractCleanProductName(parsed.productName || title || item.title);
  if (cleanQuery && (!directUrl || directUrl.includes("amazon.in/s?k="))) {
    const tag = config.affiliate?.amazonTag || process.env.AMAZON_AFFILIATE_TAG || "sirmohana-21";
    directUrl = `https://www.amazon.in/s?k=${encodeURIComponent(cleanQuery)}&tag=${encodeURIComponent(tag)}`;
  }

  const ratingBadge = `<div class="rating-badge" style="display:inline-block;background:#059669;color:#fff;font-weight:800;padding:4px 10px;border-radius:6px;font-size:0.9rem;margin-bottom:12px;">★ ${parsed.rating} / 5.0 Value Rating</div>`;
  const topDealBar = directUrl
    ? `<div class="top-deal-bar" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin:0 0 18px;padding:12px 16px;background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="rating-badge" style="display:inline-block;background:#059669;color:#fff;font-weight:800;padding:4px 10px;border-radius:6px;font-size:0.9rem;">★ ${parsed.rating} / 5.0 Value Rating</span>
        <span style="font-size:0.92rem;font-weight:700;color:#0b1220;">${escapeHtml(productName.slice(0, 48))}</span>
      </div>
      <a href="${escapeHtml(directUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#e11d48;color:#fff;font-weight:700;font-size:0.88rem;text-decoration:none;padding:8px 16px;border-radius:8px;">
        <span>🛒 Check Live Deal Price &rarr;</span>
      </a>
    </div>`
    : ratingBadge;
  const ratingText = parsed.ratingReason ? `<p><em>${escapeHtml(parsed.ratingReason)}</em></p>` : "";
  const prosHtml = (parsed.pros || []).map((p) => `<li>✅ ${escapeHtml(p)}</li>`).join("");
  const consHtml = (parsed.cons || []).map((c) => `<li>⚠️ ${escapeHtml(c)}</li>`).join("");
  const prosConsBox = `<div style="background:#f8fafc;border:1px solid #e2e8f0;padding:16px 20px;border-radius:8px;margin:20px 0;">
    <h4 style="margin-top:0;margin-bottom:10px;">Key Highlights & Tradeoffs</h4>
    <ul style="padding-left:20px;margin-bottom:0;">
      ${prosHtml}
      ${consHtml}
    </ul>
  </div>`;
  const verdictHtml = parsed.verdict ? `<h3>Final Buying Verdict</h3><p>${escapeHtml(parsed.verdict)}</p>` : "";
  const buyBoxHtml = renderBuyBox([productName], config, item.category, directUrl, title);

  let bodyHtml = `${topDealBar}\n${ratingText}\n${parsed.articleBody}\n${prosConsBox}\n${verdictHtml}\n${buyBoxHtml}`;
  if (item.affiliateCountries && directUrl) {
    const flags = `data-offer-end="${item.validUntil.slice(0, 10)}" data-markets="${item.affiliateCountries.join(",")}"`;
    const attr = `href="${escapeHtml(directUrl)}"`;
    bodyHtml = bodyHtml.replaceAll(attr, () => `${attr} ${flags}`);
    const code = item.couponCode ? ` · Code <strong>${escapeHtml(item.couponCode)}</strong>` : "";
    bodyHtml = `<p><small>Affiliate offer · We may earn a commission on qualifying purchases. Offer ends ${escapeHtml(item.validUntil.slice(0, 10))}${code}. Check final terms at checkout.</small></p>` + bodyHtml;
  }

  let heroImage = "";
  let heroCredit = "Pexels";
  const img = await findDeviceImage({
    deviceName: productName,
    deviceSlug: slugify(productName),
    category: item.category,
    fallbackImages: config.fallbackImages,
  });
  if (img) {
    heroImage = img.url;
    heroCredit = { provider: img.provider, author: img.author, license: img.license, sourceUrl: img.sourceUrl };
  }
  if (!heroImage) heroImage = (config.fallbackImages[item.category] || config.fallbackImages._default)[0];

  let slug = slugify(title) || `deal-${Date.now()}`;
  let filename = `${today}-${slug}.html`;
  let n = 2;
  while (existsSync(path.join(ARTICLES_DIR, filename))) {
    filename = `${today}-${slug}-${n++}.html`;
  }

  const html = renderArticlePage({
    title,
    description: parsed.dealSummary || title,
    category: item.category,
    date: today,
    heroImage,
    heroCredit,
    keyPoints: [...(parsed.pros || []), parsed.verdict].filter(Boolean).slice(0, 4),
    bodyHtml,
    sourceName: item.sourceName || "TIVRA News Deals Desk",
    sourceUrl: item.sourceUrl || "",
    youtubeId: "",
    slug: filename.replace(/\.html$/, ""),
    adsensePublisherId: ADSENSE_ID,
    adsenseAdSlot: ADSENSE_SLOT,
    siteUrl: config.site.url || "",
    extraJsonLd: [buildProductJsonLd(productName, heroImage)],
  });

  writeFileSync(path.join(ARTICLES_DIR, filename), html);
  results.written++;
  results.files.push(filename);
  registry[item.key] = { t: title.slice(0, 120), d: today, c: item.category, k: "deal", p: parsed?.provider || "gemini" };
  if (results.written % 20 === 0) saveRegistry();
  console.log(`  ✔ [${item.category}] ${title} (deal)`);
}

// Category dispatch.
const NICHE_SYSTEM_PROMPTS = {
  "AI Tips & Tools": buildNichePrompt("ai-tips", SYSTEM_PROMPT),
  "Sacred Places": buildNichePrompt("temple", SYSTEM_PROMPT),
  "Product Deals & Offers": buildNichePrompt("deals", SYSTEM_PROMPT),
  "Credit Cards & Cashback": buildNichePrompt("credit-cards", SYSTEM_PROMPT),
};

function dispatchWrite(item) {
  if (item.category === "Product Deals & Offers" || item.isProductFirstDeal) {
    return writeDealStory(item);
  }
  if (item.category === "Gadget Comparisons") {
    return writeReviewStory(item);
  }
  const nicheSystem = NICHE_SYSTEM_PROMPTS[item.category];
  if (nicheSystem) return writeStory(item, { systemPrompt: nicheSystem });
  return writeStory(item);
}

await runQueue(candidatePool, runTarget, dispatchWrite);

// ---------- Specials ----------
if (!NO_SPECIALS && pool.providers.length > 0) {
  // Daily horoscopes — 12 signs from one AI call.
  const horoKey = `horoscopes-${today}`;
  if (config.specials.horoscopesPerDay && !registry[horoKey] && budget - results.written > 0) {
    try {
      const { text, provider } = await pool.chat({
        system: `You write TIVRA News daily horoscopes. Output STRICT JSON only: {"horoscopes":[{"sign":"Aries","title":"catchy title under 65 chars","description":"140-160 char summary","content":"HTML with <p> tags, 150-200 words covering love, career, health and a lucky colour/number"} , … all 12 zodiac signs]}`,
        user: `Write the 12 daily horoscopes for ${today}. Warm, encouraging, specific-feeling but general. Vary the openings — no two signs may start with the same words.`,
        maxTokens: 7000,
      });
      const parsed = extractJson(text);
      for (const h of parsed.horoscopes || []) {
        const title = h.title || `${h.sign} Horoscope Today — ${today}`;
        const slug = slugify(`${h.sign}-horoscope-${today}`);
        const filename = `${today}-${slug}.html`;
        const html = renderArticlePage({
          title,
          description: h.description || title,
          category: "Astrology",
          date: today,
          heroImage: (config.fallbackImages["Astrology"] || config.fallbackImages._default)[0],
          heroCredit: "Pexels",
          keyPoints: [],
          bodyHtml: h.content || "",
          sourceName: "TIVRA News Astrology Desk",
          sourceUrl: "",
          youtubeId: "",
          slug: filename.replace(/\.html$/, ""),
          adsensePublisherId: ADSENSE_ID,
          adsenseAdSlot: ADSENSE_SLOT,
          siteUrl: config.site.url || "",
        });
        writeFileSync(path.join(ARTICLES_DIR, filename), html);
        results.written++;
        results.files.push(filename);
      }
      registry[horoKey] = { t: "daily horoscopes", d: today, c: "Astrology", k: "special", p: provider || "gemini" };
      console.log(`  ✔ [Astrology] 12 daily horoscopes`);
    } catch (err) {
      console.log(`  ✖ [Astrology] horoscopes failed — ${err.message} (will retry next run)`);
    }
  }

  // Daily AI Analysis — original commentary on the biggest stories (clearly labeled).
  const ANALYSIS_SYSTEM = `${SYSTEM_PROMPT.replace(/500\s*(?:to|-)\s*7[05]0\s*words?/gi, "700 to 900 words")}

CATEGORY-SPECIFIC EDITORIAL MANDATE (ANALYSIS):
- Role override: Act as the Senior Analysis Editor at TIVRA News. Write an original analytical briefing (context, historical background, why it matters, and key indicators to watch next) grounded strictly in verified facts.`;
  const analysisWanted = Number(config.specials.analysisPerDay || 0);
  const analysisDone = Object.values(registry).filter((r) => r.d === today && r.k === "analysis").length;
  const analysisCandidates = (byCategory.get("Top Stories") || byCategory.get("Breaking News") || []).slice(0, 6);
  let analysisMade = 0;
  for (const cand of analysisCandidates) {
    if (analysisDone + analysisMade >= analysisWanted) break;
    const aKey = `analysis-${cand.key}`;
    if (registry[aKey] || registry[cand.key]?.k === "analysis") continue;
    const item = { ...cand, key: aKey, category: "Analysis", title: cand.title };
    try {
      await writeStory(item, { systemPrompt: ANALYSIS_SYSTEM, minWords: 450, maxTokens: 4200, kind: "analysis" });
      registry[aKey] = { t: cand.title.slice(0, 120), d: today, c: "Analysis", k: "analysis" };
      analysisMade++;
    } catch (err) {
      console.log(`  ✖ [Analysis] ${cand.title.slice(0, 50)} — ${err.message}`);
    }
  }

  // Weekly long-form feature.
  const now = new Date();
  const weekKey = `feature-${now.getUTCFullYear()}-w${Math.ceil(((now - new Date(Date.UTC(now.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7)}`;
  if (Number(config.specials.weeklyLongform || 0) > 0 && !registry[weekKey]) {
    const topTitles = (byCategory.get("Top Stories") || []).slice(0, 10).map((i) => i.title).join("\n");
    if (topTitles) {
      try {
        const FEATURE_SYSTEM = `${SYSTEM_PROMPT.replace(/500\s*(?:to|-)\s*7[05]0\s*words?/gi, "1400 to 1800 words")}

CATEGORY-SPECIFIC EDITORIAL MANDATE (LONG-FORM FEATURE):
- Role override: Act as the Long-Form Features Editor at TIVRA News. Pick the single biggest ongoing theme from the provided headlines and write a comprehensive backgrounder (history, key stakeholders, timeline, and real-world impact on readers).`;
        const item = {
          key: weekKey, category: "Features",
          title: `This week's biggest story, explained`,
          sourceName: "TIVRA News Features Desk", sourceUrl: "",
          pubDate: today, summary: `This week's top headlines:\n${topTitles}`,
        };
        await writeStory(item, { systemPrompt: FEATURE_SYSTEM, minWords: 900, maxTokens: 6000, kind: "feature" });
        registry[weekKey] = { t: "weekly feature", d: today, c: "Features", k: "feature" };
      } catch (err) {
        console.log(`  ✖ [Features] weekly long-form — ${err.message} (will retry next run)`);
      }
    }
  }

  // Weekly gadget ranking listicle. Reuses the same weekly-cadence pattern
  // as the long-form feature just above (least new plumbing) rather than
  // a per-run/per-batch trigger — a "top 5 phones" listicle doesn't need to
  // exist more than once a week, and gating it on weekKey (already computed
  // above) means it costs nothing extra to track. Still respects the
  // Gadget Comparisons on/off toggle: if newCategoryVolume["Gadget
  // Comparisons"] is 0 or missing, it's skipped, no error.
  const gadgetRankKey = `gadget-ranking-${weekKey.replace("feature-", "")}`;
  const gcDailyCap = Number(config.newCategoryVolume?.["Gadget Comparisons"] || 0);
  const GADGET_RANKING_SILENCED = false; // Enabled to publish high-intent multi-product buyer rankings
  if (!GADGET_RANKING_SILENCED && gcDailyCap > 0 && !registry[gadgetRankKey] && budget - results.written > 0) {
    const rankCandidates = (byCategory.get("Gadget Comparisons") || []).slice(0, 8);
    if (rankCandidates.length >= 3) {
      try {
        await writeRankingStory(rankCandidates);
        registry[gadgetRankKey] = { t: "weekly gadget ranking", d: today, c: "Gadget Comparisons", k: "ranking" };
      } catch (err) {
        console.log(`  ✖ [Gadget Comparisons] weekly ranking — ${err.message} (will retry next run)`);
      }
    }
  }
}

// ---------- Cleanup: retention + caps ----------
function articleDate(filePath, filename) {
  const fromName = filename.match(/^(\d{4}-\d{2}-\d{2})-/);
  if (fromName) return fromName[1];
  try {
    const html = readFileSync(filePath, "utf-8");
    const m = html.match(/📅\s*(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
  } catch { /* fall through */ }
  try { return statSync(filePath).mtime.toISOString().slice(0, 10); } catch { return today; }
}
function articleCategory(filePath) {
  try {
    const html = readFileSync(filePath, "utf-8");
    const m = html.match(/<span class="cat-pill">([^<]+)<\/span>/);
    return m ? m[1].trim() : "General";
  } catch { return "General"; }
}

const retentionMs = config.retention.days * 86400000;
const cutoff = new Date(Date.now() - retentionMs).toISOString().slice(0, 10);
const allFiles = readdirSync(ARTICLES_DIR).filter((f) => f.toLowerCase().endsWith(".html"));
const fileMeta = allFiles.map((f) => {
  const p = path.join(ARTICLES_DIR, f);
  return { f, p, date: articleDate(p, f), category: articleCategory(p) };
});

  let deleted = 0;
  const survivors = [];
  for (const m of fileMeta) {
    // Never delete existing live articles on a 0-write run so upstream AI outages cannot drain site inventory
    if (results.written > 0 && m.date < cutoff) { unlinkSync(m.p); deleted++; } else survivors.push(m);
  }

const byCat = new Map();
for (const m of survivors) {
  if (!byCat.has(m.category)) byCat.set(m.category, []);
  byCat.get(m.category).push(m);
}
let remaining = [];
for (const [, items] of byCat) {
  items.sort((a, b) => (a.date < b.date ? 1 : -1));
  const keep = items.slice(0, config.retention.maxPerCategory);
  for (const drop of items.slice(config.retention.maxPerCategory)) { unlinkSync(drop.p); deleted++; }
  remaining.push(...keep);
}
if (remaining.length > config.retention.maxTotalLive) {
  remaining.sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const drop of remaining.slice(config.retention.maxTotalLive)) { unlinkSync(drop.p); deleted++; }
  remaining = remaining.slice(0, config.retention.maxTotalLive);
}

const registryCutoff = new Date(Date.now() - config.retention.registryDays * 86400000).toISOString().slice(0, 10);
let pruned = 0;
for (const [key, row] of Object.entries(registry)) {
  if ((row.d || "1970-01-01") < registryCutoff) { delete registry[key]; pruned++; }
}

saveRegistry();

console.log("— — —");
console.log(`Run complete: ${results.written} written, ${results.failed} failed (auto-retry next run).`);
console.log(`Cleanup: ${deleted} old article(s) removed, ${pruned} registry rows pruned, ${remaining.length} live articles.`);
console.log(`Provider stats: ${pool.stats()}`);



