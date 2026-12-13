import fs from 'fs';
import path from 'path';

const SITE_URL = 'https://tivranews.com';
const DISPATCHED_FILE = path.resolve('data/dispatched.json');

export function isMonetizedDeal(article) {
  if (!article) return false;
  const cat = (article.category || '').toLowerCase();
  const title = (article.title || '').toLowerCase();
  
  // Exclude non-commercial / sensitive categories
  const nonCommercialCats = ['world', 'india', 'politics', 'wars & conflicts', 'crime & law', 'sacred places', 'religion', 'culture', 'environment', 'hyderabad', 'chennai', 'bengaluru', 'delhi', 'mumbai', 'sports', 'astrology'];
  if (nonCommercialCats.includes(cat)) return false;

  // Strict commercial categories
  if (cat.includes('deal') || cat.includes('offer') || cat.includes('cashback') || cat.includes('card') || cat.includes('gadget')) {
    return true;
  }
  
  // Strict commercial shopping brands & keywords
  return /\b(discount|discounts|price drop|cashback|loot|coupon|coupons|ajio|myntra|reliance digital|croma|tata cliq|amazon|flipkart|payroll|b2b saas)\b|\b\d+%\s*off\b/i.test(title);
}

export function pickTelegramDeals(articles, limit = 4) {
  if (!Array.isArray(articles) || articles.length === 0) return [];
  // Exclusively filter for monetized deals, offers, discounts, and high-ticket reward stories
  const dealsOnly = articles.filter(isMonetizedDeal);
  
  // Newest deals first
  dealsOnly.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return dealsOnly.slice(0, limit);
}

export function pickTopStories(articles, limit = 3) {
  if (!Array.isArray(articles) || articles.length === 0) return [];
  return [...articles].slice(0, limit);
}

export function resolveCleanArticleUrl(article = {}) {
  const rawUrl = String(article.url || "").trim();
  const rawSlug = String(article.slug || "").trim().replace(/^\/?articles\//i, "").replace(/\.html$/i, "");
  if (rawUrl.startsWith("http")) {
    return rawUrl.replace(/\.html$/i, "");
  }
  if (rawUrl.startsWith("/")) {
    return `${SITE_URL}${rawUrl.replace(/\.html$/i, "")}`;
  }
  return `${SITE_URL}/articles/${rawSlug}`;
}

export function normalizeDispatchKey(val = "") {
  return String(val || "")
    .trim()
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/?articles\//i, "")
    .replace(/\.html$/i, "");
}

export function buildOneSignalPayload(appId, article) {
  const fullUrl = resolveCleanArticleUrl(article);
  const isDeal = (article.category || '').toLowerCase().includes('deal') || /deal|sale|price/i.test(article.title);
  const heading = isDeal ? `🔥 Top Deal: ${article.title}` : `⚡ Breaking: ${article.title}`;

  return {
    app_id: appId,
    included_segments: ['All'],
    headings: { en: heading.slice(0, 100) },
    contents: { en: (article.description || article.title).slice(0, 180) },
    url: fullUrl,
    big_picture: article.image || undefined,
    chrome_web_image: article.image || undefined
  };
}

export function buildTelegramMessage(article) {
  const fullUrl = resolveCleanArticleUrl(article);
  const cat = (article.category || '').toLowerCase();
  const title = article.title || '';
  const isFashion = /ajio|fashion|clothing|shoes|sneaker|kurta|shirt|myntra/i.test(title) || cat.includes('lifestyle');
  const isTravel = /flight|travel|hotel|resort|vacation|cruise|tourism|airline|stay/i.test(title) || cat.includes('travel');
  const isEducation = /course|learn|certificate|degree|tutorial|training|upskill|exam|university/i.test(title) || cat.includes('education');
  const isHosting = /hosting|cloud|server|domain|vps|wordpress/i.test(title);
  const isPayroll = /payroll|remote work|saas|contractor|hiring/i.test(title);
  const isFinance = cat.includes('card') || cat.includes('bank') || cat.includes('cashback') || cat.includes('insurance') || /credit card|fixed deposit|savings account/i.test(title);
  const isDeal = cat.includes('deal') || /deal|sale|price drop|discount|loot/i.test(title);

  let icon = '📰';
  let extraCta = '';

  const sbiCplUrl = "https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fwww.sbicard.com%2Fsprint%2Fcashback";
  const auCplUrl = "https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fcconboarding.au.bank.in%2Fauccself%2F";
  const scapiaCplUrl = "https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fapply.scapia.cards%2Flanding_page";

  if (isPayroll) {
    icon = '💼';
    extraCta = `\n\n💼 <b>Global Payroll &amp; Hiring:</b> <a href="https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fwww.riseworks.io">Explore Rise Global Payroll Plans</a>`;
  } else if (isFinance) {
    icon = '💳';
    extraCta = `\n\n💳 <b>Top Credit Card Perks:</b> <a href="${sbiCplUrl}">Apply for SBI Simply Click (₹500 Voucher)</a> | <a href="${auCplUrl}">AU Bank Lifetime Free Card</a>`;
  } else if (isTravel) {
    icon = '✈️';
    extraCta = `\n\n✈️ <b>Travel &amp; Lounge Access:</b> <a href="${scapiaCplUrl}">Get Scapia Zero-Forex Card (Free Lounge)</a> | <a href="https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fwww.makemytrip.com%2Fhotels">MakeMyTrip Hotel Deals</a>`;
  } else if (isEducation) {
    icon = '🎓';
    extraCta = `\n\n🎓 <b>Top Certifications:</b> <a href="https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fwww.coursera.org">Explore Coursera Certificates</a>`;
  } else if (isHosting) {
    icon = '⚡';
    extraCta = `\n\n⚡ <b>Web Hosting Deal:</b> <a href="https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fwww.bluehost.com%2F">Get Bluehost Cloud &amp; WordPress Hosting</a>`;
  } else if (isFashion) {
    icon = '👗';
    extraCta = `\n\n🛍️ <b>Fashion Sale:</b> <a href="https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fajiogram.ajio.com%2F">Shop Ajio Deals (Up to 80% Off)</a> | <a href="https://linksredirect.com/?cid=316413&subid=tivra_distribute&source=api&url=https%3A%2F%2Fwww.tatacliq.com">Tata CLiQ Offers</a>`;
  } else if (isDeal) {
    icon = '🛍️';
    extraCta = `\n\n⚡ <b>Verified Deals &amp; Cashback:</b> <a href="${sbiCplUrl}">Get 10% Extra Cashback with SBI Simply Click</a> | <a href="https://www.amazon.in/deals?tag=sirmohana-21">Amazon Deals</a>`;
  } else {
    // General News stories: rotate high-converting CPL CTA
    extraCta = `\n\n⚡ <b>Special Offer:</b> <a href="${sbiCplUrl}">Apply for SBI Simply Click Credit Card (Instant Approval)</a>`;
  }

  return `${icon} <b>${escapeHtml(title)}</b>\n\n${escapeHtml((article.description || '').slice(0, 200))}\n\n👉 <a href="${fullUrl}">Read Full Story</a>${extraCta}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    return res;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

async function sendOneSignal(article, isDryRun) {
  const appId = process.env.ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;

  if (!appId || !apiKey) {
    console.log('[OneSignal] Credentials not set in environment (skipping push notification).');
    return false;
  }

  const payload = buildOneSignalPayload(appId, article);

  if (isDryRun) {
    console.log('[OneSignal Dry-Run] Would send payload:', JSON.stringify(payload, null, 2));
    return true;
  }

  try {
    const res = await fetchWithTimeout('https://onesignal.com/api/v1/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${apiKey}`
      },
      body: JSON.stringify(payload)
    }, 5000);

    if (res.ok) {
      console.log(`[OneSignal] Push sent successfully for: ${article.slug}`);
      return true;
    } else {
      const err = await res.text();
      console.warn(`[OneSignal] API responded with status ${res.status}: ${err}`);
      return false;
    }
  } catch (err) {
    console.warn(`[OneSignal] Request failed: ${err.message}`);
    return false;
  }
}

async function sendTelegram(article, isDryRun) {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const channelId = process.env.TELEGRAM_CHANNEL_ID || process.env.TELEGRAM_CHAT_ID || "@tivranews_official";

  if (!token || !channelId) {
    console.log('[Telegram] Credentials not set in environment (skipping Telegram post).');
    return false;
  }

  const text = buildTelegramMessage(article);

  if (isDryRun) {
    console.log('[Telegram Dry-Run] Would post message:\n' + text);
    return true;
  }

  try {
    const res = await fetchWithTimeout(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: channelId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: false
      })
    }, 5000);

    if (res.ok) {
      console.log(`[Telegram] Message posted successfully for: ${article.slug}`);
      return true;
    } else {
      const err = await res.text();
      console.warn(`[Telegram] API responded with status ${res.status}: ${err}`);
      return false;
    }
  } catch (err) {
    console.warn(`[Telegram] Request failed: ${err.message}`);
    return false;
  }
}

function loadDispatched() {
  try {
    if (fs.existsSync(DISPATCHED_FILE)) {
      return JSON.parse(fs.readFileSync(DISPATCHED_FILE, 'utf8'));
    }
  } catch (e) {
    // Ignore corrupt state
  }
  return [];
}

function saveDispatched(list) {
  try {
    const dir = path.dirname(DISPATCHED_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(DISPATCHED_FILE, JSON.stringify(list.slice(-500), null, 2), 'utf8');
  } catch (e) {
    console.warn('Could not save dispatched state:', e.message);
  }
}

export async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  console.log(`Starting TIVRA News Distribution Dispatcher... (Dry-Run: ${isDryRun})`);

  let articles = [];
  const feedPath = path.resolve('public/feed-latest.json');
  const altFeedPath = path.resolve('public/articles.json');

  if (fs.existsSync(feedPath)) {
    articles = JSON.parse(fs.readFileSync(feedPath, 'utf8')).articles || [];
  } else if (fs.existsSync(altFeedPath)) {
    articles = JSON.parse(fs.readFileSync(altFeedPath, 'utf8')).articles || [];
  }

  if (articles.length === 0) {
    console.log('No articles found in public feed to distribute.');
    return;
  }

  const dispatched = loadDispatched();
  const dispatchedSet = new Set(dispatched.map(normalizeDispatchKey).filter(Boolean));

  const candidates = articles.filter(a => {
    const key = normalizeDispatchKey(a.slug || a.url);
    return key && !dispatchedSet.has(key);
  });
  const topPicks = pickTopStories(candidates, 3);

  if (topPicks.length === 0) {
    console.log('All recent top stories have already been dispatched.');
    return;
  }

  console.log(`Found ${topPicks.length} fresh top stories to distribute.`);

  // 1. OneSignal Web Push: Top 2 stories (Deals or Breaking News)
  for (const article of topPicks.slice(0, 2)) {
    console.log(`-> OneSignal Push: "${article.title}"`);
    const sent = await sendOneSignal(article, isDryRun);
    const key = normalizeDispatchKey(article.slug || article.url);
    if (!isDryRun && sent && key && !dispatchedSet.has(key)) {
      dispatched.push(key);
      dispatchedSet.add(key);
    }
  }

  // 2. Telegram Broadcast: STRICTLY Deals, Offers, Discounts & Monetized Affiliate Posts
  if (String(process.env.TELEGRAM_ENABLED || '').toLowerCase() === 'true') {
    const telegramDeals = pickTelegramDeals(candidates, 4);
    if (telegramDeals.length > 0) {
      console.log(`Found ${telegramDeals.length} fresh monetized deals to broadcast to Telegram.`);
      for (const deal of telegramDeals) {
        console.log(`-> Telegram Deal Post: "${deal.title}"`);
        const sent = await sendTelegram(deal, isDryRun);
        const key = normalizeDispatchKey(deal.slug || deal.url);
        if (!isDryRun && sent && key && !dispatchedSet.has(key)) {
          dispatched.push(key);
          dispatchedSet.add(key);
        }
      }
    } else {
      console.log('No fresh deal/discount articles in this run for Telegram (skipping generic news to keep Telegram 100% Deals-focused).');
    }
  } else {
    console.log('[Telegram] Distribution is currently on hold (set TELEGRAM_ENABLED=true to re-enable).');
  }

  if (!isDryRun) {
    saveDispatched(dispatched);
  }

  console.log('Distribution completed successfully.');
}

// Run CLI if invoked directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch(err => {
    console.warn('Distribution encountered an unhandled error but exited safely:', err.message);
    process.exit(0);
  });
}
