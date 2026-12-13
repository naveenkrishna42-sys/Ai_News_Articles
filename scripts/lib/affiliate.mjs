/**
 * TIVRA News — Universal Contextual Affiliate & Commercial Action Hub
 *
 * Algorithmic, dynamic monetization engine:
 * 1. High-Payout CPL Financial Routing (AU Bank ₹1,950, Axis ₹1,890, SBI ₹1,890, HDFC ₹1,829, Scapia ₹1,200).
 * 2. Dedicated Vertical Routing:
 *    - Travel -> Scapia Zero-Forex Card, MakeMyTrip, Agoda, Trip.com.
 *    - Education & Courses -> Coursera, Udemy.
 *    - Web Hosting & SaaS -> Hostinger, Verpex, AppSumo.
 *    - Fashion -> Ajio, Myntra, Tata CLiQ.
 *    - Physical Tech / Gadgets -> Amazon, Flipkart, Croma, Reliance Digital.
 * 3. Dynamic In-line Listicle Item Linking (Auto-detects items in <h3> headings and injects appropriate action buttons).
 * 4. Zero dead links, zero junk queries, 100% dynamic without hardcoding.
 */

import fs from "fs";
import path from "path";
import { resolveMerchantProductUrl } from "./deals-engine.mjs";

function getAffiliateConfig() {
  try {
    const p = path.resolve("config/news-config.json");
    if (fs.existsSync(p)) {
      const cfg = JSON.parse(fs.readFileSync(p, "utf-8"));
      return cfg.affiliate || {};
    }
  } catch {
    // fallback
  }
  return {};
}

const _affCfg = getAffiliateConfig();

export const CUELINKS_CID = process.env.CUELINKS_CID || _affCfg.cuelinks?.cid || "316413";
export const DEFAULT_AMAZON_TAG = process.env.AMAZON_AFFILIATE_TAG || _affCfg.amazonTag || "sirmohana-21";

const DISCLOSURE = "As an affiliate and partner, TIVRA News earns from qualifying purchases and verified partner referrals. Prices, discounts, and availability are subject to change.";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function cuelinksRedirect(targetUrl, cid = CUELINKS_CID, subid = "tivra_web") {
  if (!targetUrl) return "";
  return `https://linksredirect.com/?cid=${encodeURIComponent(cid)}&subid=${encodeURIComponent(subid)}&source=api&url=${encodeURIComponent(targetUrl)}`;
}

/**
 * Top-Tier Direct Campaigns (CPL Leads ₹900 - ₹1,950 & High-Commission CPS)
 */
export const HIGH_PAYOUT_CAMPAIGNS = {
  sbiSimplyClick: {
    name: "SBI Simply Click Credit Card",
    url: cuelinksRedirect("https://www.sbicard.com/sprint/cashback"),
    payout: "₹1,890 / lead",
    cta: "Apply for SBI Simply Click Card (₹500 Gift Voucher)"
  },
  auBank: {
    name: "AU Bank Credit Card",
    url: cuelinksRedirect("https://cconboarding.au.bank.in/auccself/"),
    payout: "₹1,950 / lead",
    cta: "Apply for AU Bank Credit Card (Lifetime Free)"
  },
  hdfcSwiggy: {
    name: "HDFC Swiggy Credit Card",
    url: cuelinksRedirect("https://applyonline.hdfc.bank.in/cards/credit-cards.html"),
    payout: "₹1,829 / lead",
    cta: "Apply for HDFC Swiggy Card (10% Cashback)"
  },
  scapiaTravel: {
    name: "Federal Scapia Travel Card",
    url: cuelinksRedirect("https://apply.scapia.cards/landing_page"),
    payout: "₹1,200 / lead",
    cta: "Get Scapia Card (Zero Forex & Free Lounge Access)"
  },
  axisBank: {
    name: "Axis Bank Credit Card",
    url: cuelinksRedirect("https://web.axis.bank.in/DigitalChannel/WebForm/"),
    payout: "₹1,890 / lead",
    cta: "Apply for Axis Bank Credit Card"
  },
  kotak811: {
    name: "Kotak 811 Savings Account",
    url: cuelinksRedirect("https://www.kotak811.com/open-zero-balance-savings-account"),
    payout: "₹210 / lead",
    cta: "Open Kotak 811 Zero-Balance Account Online"
  }
};

/**
 * Unmonetized / raw pass-through Cuelinks domains (verified HTTP 302 audit)
 */
export const UNTRACKED_CUELINKS_DOMAINS = [
  "flipkart.com",
  "fkrt.it",
  "myntra.com",
  "croma.com",
  "reliancedigital.in",
  "1mg.com",
  "zurichkotak.com",
  "cashify.in",
  "bluehost.in",
  "agoda.com",
  "udemy.com",
  "hostinger.com",
  "choicehotels.com",
  "ncl.com",
  "appsumo.com"
];

/**
 * Known merchant directory with clean, 100% verified tracked action buttons.
 */
export const KNOWN_MERCHANTS = [
  // --- HIGH-PAYOUT CREDIT CARDS, BANKING & INSURANCE (CPL / High CPA) ---
  {
    pattern: /sbi\s*card|sbi\s*credit|simplyclick|simply\s*click|simplysave|sbi\s*cashback/i,
    name: "SBI Simply Click",
    url: HIGH_PAYOUT_CAMPAIGNS.sbiSimplyClick.url,
    color: "#0284c7",
    icon: "💳",
    cta: "Apply for SBI Credit Card Online"
  },
  {
    pattern: /au\s*bank|au\s*small\s*finance/i,
    name: "AU Bank Credit Card",
    url: HIGH_PAYOUT_CAMPAIGNS.auBank.url,
    color: "#7c3aed",
    icon: "💳",
    cta: "Apply for AU Bank Lifetime Free Card"
  },
  {
    pattern: /hdfc\s*swiggy|swiggy\s*card|hdfc\s*credit|hdfc\s*bank\s*card/i,
    name: "HDFC Swiggy Card",
    url: HIGH_PAYOUT_CAMPAIGNS.hdfcSwiggy.url,
    color: "#ea580c",
    icon: "💳",
    cta: "Apply for HDFC Swiggy Card (10% Cashback)"
  },
  {
    pattern: /axis\s*bank|axis\s*credit|flipkart\s*axis|ace\s*credit\s*card/i,
    name: "Axis Bank Credit Card",
    url: HIGH_PAYOUT_CAMPAIGNS.axisBank.url,
    color: "#991b1b",
    icon: "💳",
    cta: "Apply for Axis Bank Credit Card"
  },
  {
    pattern: /kiwi\s*(?:rupay|card|upi)|gokiwi/i,
    name: "Kiwi RuPay Card",
    url: cuelinksRedirect("https://apply.gokiwi.in/"),
    color: "#15803d",
    icon: "💳",
    cta: "Apply for Kiwi RuPay UPI Credit Card"
  },
  {
    pattern: /scapia|zero\s*forex/i,
    name: "Federal Scapia",
    url: HIGH_PAYOUT_CAMPAIGNS.scapiaTravel.url,
    color: "#059669",
    icon: "✈️",
    cta: "Get Scapia Zero Forex Card (Lounge Access)"
  },
  {
    pattern: /kotak\s*811|zero\s*balance/i,
    name: "Kotak 811",
    url: HIGH_PAYOUT_CAMPAIGNS.kotak811.url,
    color: "#dc2626",
    icon: "🏦",
    cta: "Open Kotak 811 Zero Balance Account"
  },
  {
    pattern: /star\s*health|health\s*insurance/i,
    name: "Star Health",
    url: cuelinksRedirect("https://www.starhealth.in/lp/health-insurance/affiliate/"),
    color: "#0284c7",
    icon: "🛡️",
    cta: "Get Star Health Insurance Quote"
  },

  // --- TRAVEL & HOSPITALITY (100% TRACKED) ---
  {
    pattern: /trip\.com/i,
    name: "Trip.com",
    url: cuelinksRedirect("https://www.trip.com"),
    color: "#0284c7",
    icon: "✈️",
    cta: "Book Flights & Stays on Trip.com"
  },
  {
    pattern: /makemytrip/i,
    name: "MakeMyTrip",
    url: cuelinksRedirect("https://www.makemytrip.com/hotels"),
    color: "#eb2026",
    icon: "✈️",
    cta: "Book Hotels & Stays on MakeMyTrip"
  },
  {
    pattern: /goibibo/i,
    name: "Goibibo Hotels",
    url: cuelinksRedirect("https://www.goibibo.com/hotels"),
    color: "#2563eb",
    icon: "🏨",
    cta: "Book Hotels on Goibibo"
  },
  {
    pattern: /cleartrip/i,
    name: "Cleartrip",
    url: cuelinksRedirect("https://www.cleartrip.com/hotels"),
    color: "#f97316",
    icon: "✈️",
    cta: "Book on Cleartrip"
  },

  // --- ONLINE EDUCATION & COURSES (100% TRACKED) ---
  {
    pattern: /coursera/i,
    name: "Coursera",
    url: cuelinksRedirect("https://www.coursera.org"),
    color: "#0056d2",
    icon: "🎓",
    cta: "Explore Coursera Certificates & Degrees"
  },

  // --- WEB HOSTING, FINTECH & SAAS (100% TRACKED) ---
  {
    pattern: /bluehost/i,
    name: "Bluehost",
    url: cuelinksRedirect("https://www.bluehost.com/"),
    color: "#2563eb",
    icon: "⚡",
    cta: "Get Bluehost Web Hosting Deals"
  },
  {
    pattern: /verpex/i,
    name: "Verpex Cloud Hosting",
    url: cuelinksRedirect("https://verpex.com"),
    color: "#4f46e5",
    icon: "⚡",
    cta: "Get 70% Off on Verpex Hosting"
  },
  {
    pattern: /airwallex/i,
    name: "Airwallex",
    url: cuelinksRedirect("https://www.airwallex.com"),
    color: "#4338ca",
    icon: "🌐",
    cta: "Open Airwallex Global Business Account"
  },

  // --- RETAIL, ELECTRONICS & FASHION (100% TRACKED) ---
  {
    pattern: /\bboat\b|airdopes|nirvana/i,
    name: "boAt",
    url: cuelinksRedirect("https://www.boat-lifestyle.com/"),
    color: "#dc2626",
    icon: "🎧",
    cta: "Shop Official boAt Store"
  },
  {
    pattern: /healthkart|muscleblaze|whey/i,
    name: "HealthKart",
    url: cuelinksRedirect("https://www.healthkart.com/"),
    color: "#0ea5e9",
    icon: "💪",
    cta: "Shop at HealthKart"
  },
  {
    pattern: /lenovo|thinkpad|ideapad|legion/i,
    name: "Lenovo India",
    url: cuelinksRedirect("https://www.lenovo.com/in/en/"),
    color: "#dc2626",
    icon: "💻",
    cta: "Shop Official Lenovo Store"
  },
  {
    pattern: /\bacer\b|predator|nitro/i,
    name: "Acer India",
    url: cuelinksRedirect("https://store.acer.com/en-in/"),
    color: "#16a34a",
    icon: "💻",
    cta: "Shop Official Acer Store"
  },
  {
    pattern: /ajio/i,
    name: "Ajio",
    url: cuelinksRedirect("https://ajiogram.ajio.com/"),
    color: "#2c4152",
    icon: "👗",
    cta: "Buy at Ajio (Official Store Deals)"
  },
  {
    pattern: /tata\s*cliq|tatacliq/i,
    name: "Tata CLiQ",
    url: cuelinksRedirect("https://www.tatacliq.com"),
    color: "#da1c5c",
    icon: "🛍️",
    cta: "Buy at Tata CLiQ"
  },
  {
    pattern: /nykaa/i,
    name: "Nykaa",
    url: cuelinksRedirect("https://www.nykaa.com"),
    color: "#fc2779",
    icon: "💄",
    cta: "Buy at Nykaa"
  },
  {
    pattern: /firstcry|\bbaby\b/i,
    name: "FirstCry",
    url: cuelinksRedirect("https://www.firstcry.com"),
    color: "#ff7043",
    icon: "🍼",
    cta: "Buy at FirstCry"
  },
  {
    pattern: /vijay\s*sales/i,
    name: "Vijay Sales",
    url: cuelinksRedirect("https://www.vijaysales.com"),
    color: "#d8232a",
    icon: "🛒",
    cta: "Buy at Vijay Sales"
  },
  {
    pattern: /payroll|hr\s*saas|workforce|remote\s*hiring|contractor|rise\s*works|keka/i,
    name: "Rise Works",
    url: cuelinksRedirect("https://www.riseworks.io"),
    color: "#059669",
    icon: "💼",
    cta: "Get Started on Rise Works ($350 Bounty)"
  },
  {
    pattern: /amazon/i,
    name: "Amazon",
    url: `https://www.amazon.in/deals?tag=${encodeURIComponent(DEFAULT_AMAZON_TAG)}`,
    color: "#e11d48",
    icon: "🛒",
    cta: "Buy at Amazon"
  }
];

export const INDIA_ONLY_MERCHANT_DOMAINS = [
  "flipkart.com",
  "vijaysales.com",
  "tatacliq.com",
  "ajiogram.ajio.com",
  "ajio.com",
  "myntra.com",
  "nykaa.com",
  "firstcry.com",
  "1mg.com",
  "starhealth.in",
  "zurichkotak.com",
  "sbicard.com",
  "au.bank.in",
  "hdfc.bank.in",
  "axis.bank.in",
  "scapia.cards",
  "gokiwi.in",
  "kotak811.com",
  "bobcard.in",
  "makemytrip.com",
  "goibibo.com",
  "cleartrip.com",
  "boat-lifestyle.com",
  "healthkart.com",
  "lenovo.com/in",
  "store.acer.com/en-in",
  "bluehost.in",
  "biba.in",
  "libas.in",
  "chumbak.com",
  "sugarcosmetics.com",
  "aldoshoes.in",
  "akasaair.com",
  "airindia.com",
  "buyindusvalley.in",
  "thewalletstore.in",
  "railyatri.in",
  "krvvy.com",
  "plumgoodness.com",
  "pepejeans.in",
  "zanducare.com",
  "gharsoaps.shop",
  "earthrhythm.com",
  "palmonas.com",
  "kindlife.in",
  "sleepwell.com"
];

export function isIndiaOnlyUrl(url = "") {
  if (!url) return false;
  let decoded = String(url);
  try { decoded = decodeURIComponent(decoded); } catch {}
  const lower = decoded.toLowerCase();
  if (INDIA_ONLY_MERCHANT_DOMAINS.some((d) => lower.includes(d))) return true;

  // Catch any wrapped target URL with an Indian .in ccTLD (excluding amazon.in & linkedin.com)
  let targetToCheck = lower;
  const urlParamMatch = lower.match(/[?&]url=([^&]+)/);
  if (urlParamMatch && urlParamMatch[1]) {
    try { targetToCheck = decodeURIComponent(urlParamMatch[1]).toLowerCase(); } catch { targetToCheck = urlParamMatch[1]; }
  }
  try {
    const parsedHost = new URL(targetToCheck).hostname.toLowerCase();
    if (parsedHost.endsWith(".in") && !parsedHost.endsWith("amazon.in") && parsedHost !== "linkedin.in") {
      return true;
    }
  } catch {
    // ignore non-URL fragments
  }
  return false;
}

export function tagIndiaOnlyLinks(html = "") {
  if (!html) return html;
  return html.replace(/<a\s+href="([^"]+)"(?![^>]*\bdata-geo)/gi, (match, href) => {
    const rawHref = href.replace(/&amp;/g, "&");
    if (rawHref.includes("mobile+accessories+under+499")) {
      return `<a href="${href}" data-geo-price="IN"`;
    }
    if (isIndiaOnlyUrl(rawHref)) {
      return `<a href="${href}" data-geo="IN"`;
    }
    return match;
  });
}

/**
 * Strict product name sanitizer.
 */
export function sanitizeProductName(name) {
  if (!name) return "";
  const rawName = String(name).trim();
  let clean = rawName;

  clean = clean.replace(/^(?:tivra\s+alert:\s*|deal\s+alert:\s*|buyer['’]?s\s+guide:\s*)/i, "").trim();

  if (clean.includes(":")) clean = clean.split(":")[0].trim();
  if (clean.includes(" — ")) clean = clean.split(" — ")[0].trim();
  if (clean.includes(" – ")) clean = clean.split(" – ")[0].trim();
  if (clean.includes(" - ")) clean = clean.split(" - ")[0].trim();

  const genericListiclePattern = /^(top|best)\s*\d+|shopping\s*sites|sites\s*in\s*india|ecommerce|how\s*to|why\s+|what\s+to\s+expect|^(?:i|we|this|these|that|staring|prepare|impressive|ultimate|decode|decoding|navigating|maximizing|evaluating|unpacking|anticipating)\b|^\[award/i;
  if (genericListiclePattern.test(clean)) {
    return "";
  }

  const dealBuzzwords = /\b(pre-black\s*friday|early\s*black\s*friday|black\s*friday|cyber\s*monday|prime\s*day|amazon\s*sale|flipkart\s*sale|great\s*indian\s*festival|big\s*billion\s*days|festive\s*sale|diwali\s*sale|mega[- ]sale|deal\s*alert|deals?|offers?|sales?|price\s*drops?|price\s*cut|discounts?|massive\s*discount|steep\s*discount|flat\s*off|gets\s*a\s*huge|huge\s*discount|worth\s*the\s*investment|worth\s*the\s*money|worth\s*buying|is\s*it\s*worth\s*it|worth\s*it|full\s*review|value\s*review|price\s*review|deal\s*review|review|outlook|decoded|roundup|buying\s*guide|buyer['’]?s\s*guide|guide|value\s*analysis|analysis|forecast|strategies|strategy|amazon|flipkart)\b/gi;
  clean = clean
    .replace(dealBuzzwords, " ")
    .replace(/\b202\d\b/g, " ")
    .replace(/^['"‘’“”:\-\s]+|['"‘’“”:\-\s]+$/g, "")
    .replace(/\b(?:for|in|on|at|of|from|with|and|&|the|a|an)\s*$/i, "")
    .replace(/^(?:early|the)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (/^pixel(?:\s+\d+|\s+pro|\s+watch|\s+buds|\s+fold|\s+tablet|$)/i.test(clean) && !/\bgoogle\b/i.test(clean) && /\bgoogle\b/i.test(rawName)) {
    clean = `Google ${clean}`;
  }

  if (!clean || /^(?:tech|premium\s+tech|smart\s+buys|holiday\s+savings|\d+)$/i.test(clean)) {
    return "";
  }

  return (clean.length >= 3 && clean.length <= 38) ? clean : "";
}

/**
 * Builds direct, high-converting Amazon URL with OneLink tag sirmohana-21
 */
export function buyUrl(cleanName, config = {}) {
  const tag = config?.affiliate?.amazonTag || DEFAULT_AMAZON_TAG;
  if (!cleanName || cleanName.length < 3) {
    return `https://www.amazon.in/deals?tag=${encodeURIComponent(tag)}`;
  }
  return `https://www.amazon.in/s?k=${encodeURIComponent(cleanName)}&tag=${encodeURIComponent(tag)}`;
}

/**
 * Shared impulse deals strip linking directly to Amazon deals & under-₹499 picks.
 */
function renderQuickDealsStrip(amazonTag) {
  const encodedTag = encodeURIComponent(amazonTag || DEFAULT_AMAZON_TAG);
  return `<div style="margin-top:14px;padding-top:12px;border-top:1px dashed #e2e8f0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
  <span style="font-size:.76rem;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">⚡ Quick Deals &amp; Essentials:</span>
  <a href="https://www.amazon.in/gp/goldbox?tag=${encodedTag}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:4px;font-size:.80rem;font-weight:600;color:#0369a1;text-decoration:none;background:#f0f9ff;border:1px solid #bae6fd;padding:4px 10px;border-radius:6px;">
    <span>🔥 Lightning Deals</span>
  </a>
  <a href="https://www.amazon.in/s?k=mobile+accessories+under+499&tag=${encodedTag}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:4px;font-size:.80rem;font-weight:600;color:#0369a1;text-decoration:none;background:#f0f9ff;border:1px solid #bae6fd;padding:4px 10px;border-radius:6px;">
    <span>⚡ Tech Under ₹499</span>
  </a>
  <a href="https://www.amazon.in/gp/bestsellers?tag=${encodedTag}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:4px;font-size:.80rem;font-weight:600;color:#0369a1;text-decoration:none;background:#f0f9ff;border:1px solid #bae6fd;padding:4px 10px;border-radius:6px;">
    <span>⭐ Amazon Bestsellers</span>
  </a>
</div>`;
}

/**
 * Main Buy Box & Commercial Action Matrix Generator
 */
export function renderBuyBox(deviceNames = [], config = {}, category = "", directUrl = "", title = "") {
  return tagIndiaOnlyLinks(_renderBuyBoxInner(deviceNames, config, category, directUrl, title));
}

function _renderBuyBoxInner(deviceNames = [], config = {}, category = "", directUrl = "", title = "") {
  const catLower = (category || "").toLowerCase();
  const textContext = `${title} ${category} ${(deviceNames || []).join(" ")}`.toLowerCase();

  // STRICT AD-SENSE COMPLIANCE GATE:
  // Never show commercial buyboxes on news, politics, crime, world, sports, or health reporting!
  const nonCommercialCategories = [
    "breaking news", "top stories", "india", "world", "politics", "sports", 
    "entertainment", "health", "crime & law", "wars & conflicts", "environment",
    "culture & arts", "religion", "sacred places"
  ];
  if (nonCommercialCategories.some(nc => catLower === nc || catLower.startsWith(nc))) {
    return ""; // Zero commercial widgets on sensitive editorial news!
  }

  // 0a. DEDICATED MOTOR & CAR ACCESSORIES / FINANCE (100% Tracked — zero untracked pass-throughs)
  const isCarInsurance = /car\s*insurance|motor\s*insurance|auto\s*insurance|vehicle\s*insurance/i.test(textContext);
  if (isCarInsurance) {
    const dashcamUrl = buyUrl("car dashcam accessories", config);
    return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #0284c7;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#0369a1;margin-bottom:12px;">🛡️ Smart Auto Protection, Car Gadgets &amp; Banking Perks</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(dashcamUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#e11d48;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>🚗 Shop Car Safety &amp; Dashcams on Amazon</span>
  </a>
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.auBank.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#0284c7;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>💳 Apply for AU Bank Lifetime-Free Card</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
  }

  // 0b. VERIFIED DIRECT PRODUCT / DEAL URL (Product-First Commercial Engine)
  if (directUrl && typeof directUrl === "string" && directUrl.startsWith("http") && !directUrl.includes("news.google.com")) {
    const isUntrackedDirect = UNTRACKED_CUELINKS_DOMAINS.some((d) => directUrl.toLowerCase().includes(d));
    if (!isUntrackedDirect) {
      const candidateName = (deviceNames && deviceNames[0]) || title || "Featured Offer";
      const cleanProd = sanitizeProductName(candidateName) || candidateName;
      const amazonTag = config?.affiliate?.amazonTag || DEFAULT_AMAZON_TAG;
      return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid #e11d48;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#be123c;margin-bottom:14px;">Verified Direct Deal &amp; Official Store Offer</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(directUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#e11d48;color:#fff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 24px;border-radius:8px;transition:opacity 0.2s;">
    <span>⚡ Claim Verified Deal (${escapeHtml(cleanProd.slice(0, 45))}) &rarr;</span>
  </a>
</div>
${renderQuickDealsStrip(amazonTag)}
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
    }
  }

  // 1. CLOTHING, FASHION & FOOTWEAR LISTICLES (100% Tracked: Amazon + Ajio + Tata CLiQ + Nykaa)
  const isClothingListicle = /top\s*\d+.*(shopping|cloth|fashion|apparel|shoe|sneaker)|best.*(shopping sites|clothing sites|fashion sites|sneakers)/i.test(textContext);
  if (isClothingListicle) {
    const ajioUrl = cuelinksRedirect("https://ajiogram.ajio.com/");
    const tataUrl = cuelinksRedirect("https://www.tatacliq.com");
    const nykaaUrl = cuelinksRedirect("https://www.nykaa.com");
    const amazonFashionUrl = buyUrl("clothing fashion", config);

    return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid #e11d48;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#be123c;margin-bottom:14px;">Official Fashion Stores &amp; Verified Deals</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(amazonFashionUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#e11d48;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🛒 Buy at Amazon Fashion</span>
  </a>
  <a href="${escapeHtml(ajioUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#2c4152;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>👗 Buy at Ajio</span>
  </a>
  <a href="${escapeHtml(tataUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#da1c5c;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🛍️ Buy at Tata CLiQ</span>
  </a>
  <a href="${escapeHtml(nykaaUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#fc2779;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>💄 Buy at Nykaa</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
  }

  // 2. BROAD E-COMMERCE LISTICLES (e.g. "Top 10 Online Shopping Websites")
  const isGeneralListicle = /top\s*\d+.*(shopping|website|site|store|app)|best.*(online shopping)/i.test(textContext);
  if (isGeneralListicle) {
    const amazonTag = config?.affiliate?.amazonTag || DEFAULT_AMAZON_TAG;
    const amazonDealsUrl = `https://www.amazon.in/deals?tag=${encodeURIComponent(amazonTag)}`;
    return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid #e11d48;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#be123c;margin-bottom:14px;">Explore Verified Deals Across Top Shopping Portals</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(amazonDealsUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#e11d48;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🛒 Buy at Amazon Deals</span>
  </a>
  <a href="${escapeHtml(cuelinksRedirect("https://ajiogram.ajio.com/"))}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#2c4152;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>👗 Buy at Ajio</span>
  </a>
  <a href="${escapeHtml(cuelinksRedirect("https://www.tatacliq.com"))}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#da1c5c;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🛍️ Buy at Tata CLiQ</span>
  </a>
  <a href="${escapeHtml(cuelinksRedirect("https://www.vijaysales.com"))}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#d8232a;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🛒 Buy at Vijay Sales</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
  }

  // 3. HEALTH & TERM INSURANCE / HEALTHCARE (100% Tracked: Star Health + Amazon Health Monitors)
  const isInsurance = /health\s*insurance|term\s*insurance|life\s*insurance|mediclaim|medical\s*insurance|insurance\s*policy|policybazaar/i.test(textContext);
  if (isInsurance) {
    const starHealthUrl = cuelinksRedirect("https://www.starhealth.in/lp/health-insurance/affiliate/");
    const healthAmazonUrl = buyUrl("health monitor wellness", config);

    return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #0284c7;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#0369a1;margin-bottom:12px;">🛡️ Verified Health Insurance &amp; Wellness Protection</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(starHealthUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#0284c7;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>🛡️ Compare Star Health Insurance Plans</span>
  </a>
  <a href="${escapeHtml(healthAmazonUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#e11d48;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>🩺 Shop Health &amp; BP Monitors on Amazon</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
  }

  // 4. FINANCIAL PRODUCTS (Credit Cards, Savings, Banking - High CPL Leads)
  const isFdOrSavings = /fixed deposit|\bfd\b|senior citizen|interest rate|deposit scheme|savings account/i.test(textContext);
  const isCreditCard = /credit card|cashback card|reward card|lounge access card/i.test(textContext) || catLower.includes("credit card");
  const isFinancial = isFdOrSavings || isCreditCard || /\bbank\b|\bbanking\b|\bfinance\b/i.test(catLower);

  if (isFinancial) {
    if (isFdOrSavings) {
      return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #059669;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#047857;margin-bottom:12px;">🏦 High-Interest Savings &amp; Fixed Deposits</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.kotak811.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#059669;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>🏦 Open Kotak 811 Zero-Balance Account</span>
  </a>
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.auBank.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#7c3aed;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>⚡ AU Bank High-Interest Savings Account</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
    }

    if (isCreditCard) {
      return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #0284c7;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#0369a1;margin-bottom:12px;">💳 Top Credit Card Offers &amp; Instant Approvals</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.sbiSimplyClick.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#0284c7;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>💳 Apply for SBI Simply Click (₹500 Voucher)</span>
  </a>
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.auBank.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#7c3aed;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>💳 Apply for AU Bank (Lifetime Free)</span>
  </a>
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.hdfcSwiggy.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#ea580c;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>💳 Apply for HDFC Swiggy Card (10% Cashback)</span>
  </a>
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.scapiaTravel.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#059669;color:#ffffff;font-weight:700;font-size:.95rem;text-decoration:none;padding:12px 22px;border-radius:8px;transition:background 0.2s;">
    <span>✈️ Apply for Scapia Zero-Forex Card</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
    }
  }

  // 5. BRAND-SPECIFIC SINGLE MERCHANT DETECTION (Prioritize specific partners before broad categories)
  for (const merchant of KNOWN_MERCHANTS) {
    if (merchant.pattern.test(textContext)) {
      const candidateName = (deviceNames && deviceNames[0]) || title || "";
      const dynamicUrl = candidateName
        ? resolveMerchantProductUrl(merchant.name, candidateName, merchant.url)
        : merchant.url;
      return `<div class="buybox" style="margin:30px 0;padding:20px 22px;background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid ${merchant.color};border-radius:0 12px 12px 0;box-shadow:0 2px 6px rgba(0,0,0,0.03);">
<div style="font-size:.82rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:${merchant.color};margin-bottom:12px;">Top Offers &amp; Official Store Deals</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(dynamicUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:${merchant.color};color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>${merchant.icon} ${escapeHtml(merchant.cta)}</span>
  </a>
</div>
<p style="font-size:.75rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
    }
  }

  // 6. TRAVEL, FLIGHTS & HOTEL STAYS (100% Tracked Global Trip.com + IN Travel)
  const isTravel = /flight|airline|hotel|resort|vacation|cruise|tourism|tourist|getaway|holiday\s*package|staycation|visa|travel/i.test(textContext);
  if (isTravel) {
    const mmtUrl = cuelinksRedirect("https://www.makemytrip.com/hotels");
    const goibiboUrl = cuelinksRedirect("https://www.goibibo.com/hotels");
    const cleartripUrl = cuelinksRedirect("https://www.cleartrip.com/hotels");
    const tripUrl = cuelinksRedirect("https://www.trip.com");

    return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #0284c7;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#0369a1;margin-bottom:12px;">✈️ Verified Travel Deals &amp; Zero-Forex Card</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(tripUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#0284c7;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>🌍 Book Flights &amp; Hotels on Trip.com</span>
  </a>
  <a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.scapiaTravel.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#059669;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>💳 Get Scapia Card (Zero Forex &amp; Airport Lounge)</span>
  </a>
  <a href="${escapeHtml(mmtUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#eb2026;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>✈️ Book Flights &amp; Hotels on MakeMyTrip</span>
  </a>
  <a href="${escapeHtml(goibiboUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#2563eb;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>🏨 Book Hotels on Goibibo</span>
  </a>
  <a href="${escapeHtml(cleartripUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#f97316;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>✈️ Book on Cleartrip</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
  }

  // 7. ONLINE COURSES, DEGREES & CAREER (100% Tracked: Coursera + Amazon Exam Books)
  const isEducation = /course|certificate|certification|degree|learning|tutorial|training|bootcamp|upskill|coursera|diploma/i.test(textContext) || catLower.includes("education");
  if (isEducation) {
    const courseraUrl = cuelinksRedirect("https://www.coursera.org");
    const booksUrl = buyUrl("certification study guide books", config);

    return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #0056d2;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#0056d2;margin-bottom:12px;">🎓 Top Accredited Online Courses &amp; Certifications</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(courseraUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#0056d2;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>🎓 Explore Coursera Professional Certificates</span>
  </a>
  <a href="${escapeHtml(booksUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#e11d48;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>📚 Exam &amp; Tech Certification Books on Amazon</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
  }

  // 8. WEB HOSTING, CLOUD, AI & SOFTWARE DEALS (100% Tracked Global Partners)
  const isHostingOrSaas = /hosting|cloud\s*server|vps|wordpress\s*hosting|domain\s*name|lifetime\s*deal|saas|software\s*deal|ai\s*tool|chatgpt|claude|gemini\s*ai/i.test(textContext) || catLower.includes("ai tips");
  if (isHostingOrSaas) {
    const bluehostUrl = cuelinksRedirect("https://www.bluehost.com/");
    const verpexUrl = cuelinksRedirect("https://verpex.com");
    const airwallexUrl = cuelinksRedirect("https://www.airwallex.com");
    const riseUrl = cuelinksRedirect("https://www.riseworks.io");

    return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #673de6;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#673de6;margin-bottom:12px;">⚡ Verified Web Hosting, Cloud &amp; Global SaaS Tools</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(bluehostUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#2563eb;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>⚡ Get Bluehost Web Hosting Deals</span>
  </a>
  <a href="${escapeHtml(verpexUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#4f46e5;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>🚀 Get 70% Off Verpex Cloud Hosting</span>
  </a>
  <a href="${escapeHtml(airwallexUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#4338ca;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>🌐 Open Airwallex Business Account</span>
  </a>
  <a href="${escapeHtml(riseUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;background:#059669;color:#ffffff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:background 0.2s;">
    <span>💼 Explore Rise Global Payroll &amp; SaaS</span>
  </a>
</div>
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
  }

  // 9. UNIVERSAL MULTI-SOURCE VALUE MATRIX (100% Tracked: Amazon Primary + Vijay Sales + Tata CLiQ)
  const candidateName = (deviceNames && deviceNames[0]) || title || "";
  const cleanProd = sanitizeProductName(candidateName);

  const amazonTag = config?.affiliate?.amazonTag || DEFAULT_AMAZON_TAG;
  const amazonUrl = cleanProd ? buyUrl(cleanProd, config) : `https://www.amazon.in/deals?tag=${encodeURIComponent(amazonTag)}`;
  const vijaySalesUrl = cuelinksRedirect("https://www.vijaysales.com");
  const tataCliqUrl = cuelinksRedirect("https://www.tatacliq.com");

  const prodLabel = cleanProd ? cleanProd : "Trending Gadgets";

  return `<div class="buybox" style="margin:30px 0;padding:22px 24px;background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid #e11d48;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">
<div style="font-size:.84rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#be123c;margin-bottom:14px;">Compare Prices &amp; Best Value Deals</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">
  <a href="${escapeHtml(amazonUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#e11d48;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🛒 Buy at Amazon (${escapeHtml(prodLabel)})</span>
  </a>
  <a href="${escapeHtml(vijaySalesUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#d8232a;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🏬 Buy at Vijay Sales</span>
  </a>
  <a href="${escapeHtml(tataCliqUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#da1c5c;color:#fff;font-weight:700;font-size:.92rem;text-decoration:none;padding:12px 20px;border-radius:8px;transition:opacity 0.2s;">
    <span>🛍️ Buy at Tata CLiQ</span>
  </a>
</div>
${renderQuickDealsStrip(amazonTag)}
<p style="font-size:.76rem;color:#64748b;margin:12px 0 0;line-height:1.4;">${escapeHtml(DISCLOSURE)}</p>
</div>`;
}

/**
 * Dynamic In-line Listicle Item Linker
 * Parses <h3> headings and injects matching store/product buttons dynamically.
 */
export function injectInlineListicleButtons(bodyHtml = "", config = {}, category = "", title = "", itemDirectUrl = "") {
  if (!bodyHtml || !bodyHtml.includes("<h3>")) return bodyHtml;

  const catLower = (category || "").toLowerCase();
  const titleLower = (title || "").toLowerCase();
  const isCarInsurance = /car\s*insurance|motor\s*insurance|auto\s*insurance|vehicle\s*insurance|zurich\s*kotak/i.test(titleLower);
  const isFinanceOrCards = !isCarInsurance && (catLower.includes("card") || catLower.includes("bank") || catLower.includes("finance") || /credit card|lounge access|fixed deposit|savings/i.test(titleLower));

  return bodyHtml.replace(/<h3>(\d+\.\s*([\s\S]*?))<\/h3>/gi, (match, fullHeading, rawTitle) => {
    const headingLower = rawTitle.toLowerCase();
    let btnHtml = "";

    // 1. Check against known merchants dynamically
    for (const merchant of KNOWN_MERCHANTS) {
      if (merchant.pattern.test(headingLower) || (isCarInsurance && /zurich.*kotak|kotak.*insurance/i.test(merchant.name))) {
        btnHtml = `<div style="margin:10px 0 16px;"><a href="${escapeHtml(merchant.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:${merchant.color};color:#fff;font-weight:700;font-size:.88rem;text-decoration:none;padding:8px 16px;border-radius:6px;"><span>${merchant.icon} ${escapeHtml(merchant.cta)}</span></a></div>`;
        break;
      }
    }

    // 1b. Dedicated Car Accessories / Banking CTA (tracked)
    if (!btnHtml && isCarInsurance) {
      const dashcamUrl = buyUrl("car dashcam accessories", config);
      btnHtml = `<div style="margin:10px 0 16px;"><a href="${escapeHtml(dashcamUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#e11d48;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>🚗 Shop Car Safety &amp; Dashcams on Amazon</span></a></div>`;
    }

    // 1c. If article has a verified direct offer URL and heading is an application step
    if (!btnHtml && itemDirectUrl && !UNTRACKED_CUELINKS_DOMAINS.some((d) => itemDirectUrl.toLowerCase().includes(d)) && /access|apply|get started|register|select|submit|choose|step|quote/i.test(headingLower)) {
      btnHtml = `<div style="margin:10px 0 16px;"><a href="${escapeHtml(itemDirectUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#0284c7;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>⚡ Apply Now (${escapeHtml(title.slice(0, 45))})</span></a></div>`;
    }

    // 2. High-Payout CPL Credit Cards & Finance (removed false-positive "elite")
    if (!btnHtml && (isFinanceOrCards || /\b(credit\s*card|debit\s*card|bank\s*account|savings\s*account|personal\s*loan|home\s*loan|reward\s*points)\b/i.test(headingLower))) {
      btnHtml = `<div style="margin:10px 0 16px;"><a href="${escapeHtml(HIGH_PAYOUT_CAMPAIGNS.sbiSimplyClick.url)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#0284c7;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>💳 Apply for Lifetime Free Card (Instant Approval)</span></a></div>`;
    } else if (!btnHtml && /hotel|flight|airline|resort|vacation|cruise|tourism|trip/i.test(headingLower)) {
      // 3. Travel & Stays (MakeMyTrip + global Trip.com tracked)
      if (!btnHtml) {
        btnHtml = `<div style="margin:10px 0 16px;display:flex;gap:8px;flex-wrap:wrap;"><a href="${escapeHtml(cuelinksRedirect('https://www.trip.com'))}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#0284c7;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>🌍 Book on Trip.com</span></a><a href="${escapeHtml(cuelinksRedirect('https://www.makemytrip.com/hotels'))}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#eb2026;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>✈️ Book on MakeMyTrip</span></a></div>`;
      }
    } else if (/course|certificate|certification|degree|learn|tutorial|training/i.test(headingLower)) {
      // 4. Online Courses & Education
      if (!btnHtml) {
        btnHtml = `<div style="margin:10px 0 16px;"><a href="${escapeHtml(cuelinksRedirect('https://www.coursera.org'))}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#0056d2;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>🎓 Enroll in Certified Course &rarr;</span></a></div>`;
      }
    } else if (!btnHtml) {
      // 5. Designated Physical Commercial Shopping Categories (100% Tracked: Amazon + Vijay Sales)
      const COMMERCIAL_SHOPPING_CATEGORIES = new Set([
        "product deals & offers",
        "gadget comparisons"
      ]);
      const isPhysicalShoppingCategory = COMMERCIAL_SHOPPING_CATEGORIES.has(catLower);
      if (isPhysicalShoppingCategory) {
        const cleanProd = sanitizeProductName(rawTitle);
        // Exclude people, abstract concepts, places, religious sites, politics, and matchups
        const isNonPhysical = /card|account|deposit|plan|scheme|service|hotel|stay|flight|cruise|pass|temple|church|mosque|shrine|vatican|cathedral|city|minister|president|police|murder|arrest|court|parliament|governor|vs\.|against|match|stance|efficiency|management|policy|reform|forecast|outlook/i.test(cleanProd);
        if (cleanProd && cleanProd.length >= 3 && !isNonPhysical) {
          const amzUrl = buyUrl(cleanProd, config);
          const vsUrl = cuelinksRedirect("https://www.vijaysales.com");
          btnHtml = `<div style="display:flex;gap:8px;margin:10px 0 16px;flex-wrap:wrap;"><a href="${escapeHtml(amzUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#e11d48;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>🛒 Buy ${escapeHtml(cleanProd)} on Amazon</span></a><a href="${escapeHtml(vsUrl)}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#d8232a;color:#fff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 14px;border-radius:6px;"><span>🏬 Buy at Vijay Sales</span></a></div>`;
        }
      }
    }

    return `<h3>${fullHeading}</h3>${tagIndiaOnlyLinks(btnHtml)}`;
  });
}
