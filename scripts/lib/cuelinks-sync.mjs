/**
 * TIVRA News — Global Multi-Country High-EPC Campaign & Offers Synchronizer (US + India + Global)
 *
 * Automatically fetches and scores active, high-EPC campaigns from Cuelinks API (v3) across:
 * 1. High-Payout CPL (Credit Cards ₹1,200 - ₹1,950/lead, Bank Accounts, Loans).
 * 2. Travel & Hospitality (Scapia Zero-Forex ₹1,200, BOB Etihad ₹1,350, Agoda, MakeMyTrip, Trip.com, Klook).
 * 3. Online Education & Courses (Coursera, Udemy).
 * 4. SaaS, Web Hosting & Cloud (Hostinger 37.5%, Verpex $52.50, Bluehost 50%, AppSumo 52.5%).
 * 5. Retail & Fashion (Ajio 9%, Myntra, Tata CLiQ, Croma, Reliance Digital, Amazon, Flipkart).
 *
 * Captures revenue from BOTH CPL Leads (highest ROI) and Sales (CPS).
 */

import { loadVerifiedOffers, inspectLink } from "./campaign-policy.mjs";
import fs from 'fs';
import path from 'path';

function loadCuelinksApiKey() {
  if (process.env.CUELINKS_API_KEY) return process.env.CUELINKS_API_KEY.trim();
  if (process.env.CUELINKS_BEARER_TOKEN) return process.env.CUELINKS_BEARER_TOKEN.trim();
  try {
    const envPath = path.resolve('.env');
    if (fs.existsSync(envPath)) {
      const envText = fs.readFileSync(envPath, 'utf8');
      const m = envText.match(/^(?:CUELINKS_API_KEY|CUELINKS_BEARER_TOKEN)\s*=\s*(.+)$/m);
      if (m && m[1]) return m[1].trim().replace(/^["']|["']$/g, '');
    }
  } catch {
    // ignore .env read errors
  }
  return "";
}

const CUELINKS_API_KEY = loadCuelinksApiKey();


/**
 * Normalizes Zurich Kotak Car Insurance URLs to avoid the expired iCubesWire /motor-insurance/ offer (#7924).
 */
export function normalizeZurichKotakUrl(url = "") {
  if (!url || !url.includes("zurichkotak.com/motor-insurance/car-insurance")) return url;
  return url
    .replace(/zurichkotak\.com%2Fmotor-insurance%2Fcar-insurance/gi, "zurichkotak.com%2Fcar-insurance")
    .replace(/zurichkotak\.com\/motor-insurance\/car-insurance/gi, "zurichkotak.com/car-insurance");
}

/**
 * Top High-Yield Fallback Campaigns across India, US, and Worldwide
 */
export const DEFAULT_CAMPAIGNS = {
  // --- HIGH-PAYOUT CPL (CREDIT CARDS & BANKING — ₹900 - ₹1,950 PER LEAD) ---
  auBankCreditCard: {
    name: "AU Bank Credit Card",
    payout: "₹1,950 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fcconboarding.au.bank.in%2Fauccself%2F",
    tier: 1,
  },
  sbiSimplyClick: {
    name: "SBI Simply Click Credit Card",
    payout: "₹1,890 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.sbicard.com%2Fsprint%2Fcashback",
    tier: 1,
  },
  sbiCashback: {
    name: "SBI Cashback Credit Card",
    payout: "₹1,890 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.sbicard.com%2Fsprint%2Fcashback",
    tier: 1,
  },
  axisBankCreditCard: {
    name: "Axis Bank Credit Card",
    payout: "₹1,890 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fweb.axis.bank.in%2FDigitalChannel%2FWebForm%2F",
    tier: 1,
  },
  hdfcSwiggyCard: {
    name: "HDFC Swiggy Cashback Credit Card",
    payout: "₹1,829 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fapplyonline.hdfc.bank.in%2Fcards%2Fcredit-cards.html",
    tier: 1,
  },
  kiwiCreditCard: {
    name: "Kiwi RuPay UPI Credit Card",
    payout: "₹1,650 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fapply.gokiwi.in%2F",
    tier: 1,
  },
  scapiaTravelCard: {
    name: "Federal Scapia Zero-Forex Travel Card",
    payout: "₹1,200 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fapply.scapia.cards%2Flanding_page",
    tier: 1,
  },
  hdfcBankCreditCard: {
    name: "HDFC Bank Credit Cards",
    payout: "₹1,050 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fapplyonline.hdfc.bank.in%2Fcards%2Fcredit-cards.html%23nbb",
    tier: 1,
  },
  kotak811Savings: {
    name: "Kotak 811 Zero Balance Savings Account",
    payout: "₹210 / lead",
    commission: "CPL",
    country: "India",
    category: "Credit Cards & Cashback",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.kotak811.com%2Fopen-zero-balance-savings-account",
    tier: 2,
  },

  // --- TRAVEL & HOSPITALITY ---
  bobEtihadCard: {
    name: "BOB Card Etihad Travel Perks",
    payout: "₹1,350 / sale",
    commission: "CPL",
    country: "India",
    category: "Travel & Hotels",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fetihadguest.bobcard.in%2F",
    tier: 1,
  },
  makeMyTrip: {
    name: "MakeMyTrip Flights & Hotels",
    payout: "Verified Deals",
    commission: "CPS",
    country: "India",
    category: "Travel & Hotels",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.makemytrip.com%2Fhotels",
    tier: 2,
  },
  agodaTravel: {
    name: "Agoda Worldwide Hotel Booking",
    payout: "6.0% / sale",
    commission: "CPS",
    country: "Global",
    category: "Travel & Hotels",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.agoda.com",
    tier: 2,
  },
  tripCom: {
    name: "Trip.com International Flights & Stays",
    payout: "7.0% / sale",
    commission: "CPS",
    country: "Global",
    category: "Travel & Hotels",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.trip.com",
    tier: 2,
  },

  // --- ONLINE COURSES & CAREER ---
  courseraCourses: {
    name: "Coursera Professional Certificates & Degrees",
    payout: "20.0% / sale",
    commission: "CPS",
    country: "Global",
    category: "Education & Career",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.coursera.org",
    tier: 2,
  },
  udemyCourses: {
    name: "Udemy Tech & Business Courses",
    payout: "15.0% / sale",
    commission: "CPS",
    country: "Global",
    category: "Education & Career",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.udemy.com",
    tier: 2,
  },

  // --- SAAS, CLOUD & WEB HOSTING ---
  hostinger: {
    name: "Hostinger Cloud & Web Hosting",
    payout: "37.50% / sale",
    commission: "CPS",
    country: "Global",
    category: "Web Hosting & Cloud",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.hostinger.com",
    tier: 1,
  },
  // --- US HIGH-EPC & GLOBAL BOUNTIES ---
  choiceHotels: {
    name: "Choice Hotels US & International",
    payout: "$32.14 / click",
    commission: "CPC",
    epc7Day: 66.22,
    country: "US",
    category: "Travel & Hotels",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.choicehotels.com",
    tier: 1,
  },
  airwallex: {
    name: "Airwallex Global Business Account",
    payout: "₹20,250 / sale",
    commission: "CPS",
    epc7Day: 65.18,
    country: "US",
    category: "Business & SaaS",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.airwallex.com",
    tier: 1,
  },
  appsumo: {
    name: "AppSumo Lifetime Software Deals",
    payout: "52.50% / sale",
    commission: "CPS",
    country: "Global",
    category: "Software & AI Tools",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fappsumo.com",
    tier: 2,
  },
  verpexHosting: {
    name: "Verpex Cloud Web Hosting",
    payout: "$52.50 / sale",
    commission: "CPS",
    country: "US",
    category: "Web Hosting & Cloud",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fverpex.com",
    tier: 1,
  },

  // --- HIGH-VOLUME COMMERCE & FASHION ---
  ajioFashion: {
    name: "Ajio Fashion & Apparel",
    commission: "9% CPS",
    payout: "9%",
    country: "India",
    category: "Product Deals & Offers",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fajiogram.ajio.com%2F",
    tier: 2,
  },
  myntraFashion: {
    name: "Myntra Fashion Deals",
    commission: "CPS",
    payout: "Verified Deals",
    country: "India",
    category: "Product Deals & Offers",
    url: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.myntra.com",
    tier: 2,
  }
};

/**
 * Universal Offer & Campaign Scoring Function
 * Accounts for 7-Day EPC, High Fixed Bounties (CPL), and High Commission %
 */
export function scoreOffer(offer) {
  const payoutStr = String(offer.payout || offer.discount || offer.commission || "");
  const numMatch = payoutStr.match(/(\d+(\.\d+)?)/);
  const numValue = numMatch ? parseFloat(numMatch[1]) : 0;
  const epc = parseFloat(offer.epc7Day || offer.epc || 0);

  // 1. High-payout CPL (Credit Cards & Banking ₹900 - ₹2,000) or Mega Fixed Bounties (>= 5,000)
  if (offer.commission === "CPL" || offer.payout_type === "Per Lead" || (!payoutStr.includes("%") && numValue >= 900) || epc >= 30 || /choice hotels|airwallex|payroll/i.test(offer.title || offer.name || "")) {
    return { tier: 1, label: "Top High-Payout Lead / Global Bounty", score: 3000 + numValue + epc * 10 };
  }

  // 2. High Percentage CPS (>= 7% e.g. AppSumo 52.5%, Ajio 9%, Hostinger 37%) or High CPC ($5+)
  if (payoutStr.includes("%") || (offer.commission === "CPS" && numValue >= 7) || epc >= 10) {
    return { tier: 2, label: "High-Commission CPS", score: 1000 + numValue * 10 + epc * 5 };
  }

  // 3. High-Volume Retail & Global Travel (Trip.com, Agoda, Myntra, Tata CLiQ)
  if (/trip|agoda|myntra|ajio|tatacliq|croma|reliance/i.test(offer.title || offer.name || "")) {
    return { tier: 3, label: "High-Volume Commerce & Travel", score: 500 + numValue * 5 };
  }

  return { tier: 4, label: "Standard Commercial Deal", score: 100 + numValue };
}

/**
 * Converts any target URL into an official Cuelinks affiliate link.
 * If shorten=true, requests a branded clnk.in shortlink.
 * A redirect alone does not indicate an affiliated campaign.
 */
export async function convertLinkToCuelinks(targetUrl, shorten = false, apiKey = CUELINKS_API_KEY) {
  if (!targetUrl || typeof targetUrl !== "string" || !targetUrl.startsWith("http")) return "";
  const fallback = "";
  if (!apiKey) return fallback;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch("https://developers.cuelinks.com/pub_api/v3/links/convert", {
      method: "POST",
      headers: {
        "Authorization": `Token ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        url: targetUrl,
        channel_id: 316413,
        shorten: Boolean(shorten)
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!res.ok) return fallback;
    const json = await res.json();
    if (json?.data?.affiliated === true) {
      if (shorten && json.data.short_url) return json.data.short_url;
      if (inspectLink(json.data.tracking_url)) return json.data.tracking_url;
    }
    return fallback;
  } catch (e) {
    return fallback;
  }
}

/**
 * Filters out expired offers based on end_date or status.
 */
export function filterActiveOffers(offers = []) {
  const now = new Date();
  return offers.filter((item) => {
    if (!item) return false;
    if (item.status && item.status.toLowerCase() === 'inactive') return false;
    if (item.end_date) {
      const expiry = new Date(item.end_date);
      if (!isNaN(expiry.getTime()) && expiry < now) {
        return false; // Expired
      }
    }
    // Enforce channel ID 316413 on any linksredirect URL and normalize Zurich Kotak endpoint
    if (item.tracking_url && item.tracking_url.includes("linksredirect.com")) {
      item.tracking_url = normalizeZurichKotakUrl(item.tracking_url.replace(/cid=\d+/, "cid=316413"));
    }
    if (item.url) {
      item.url = normalizeZurichKotakUrl(item.url);
    }
    return true;
  });
}

// Cache only within a run. Never reuse an earlier run's approvals or fallback claims.
const pending = new Map();
export async function fetchLiveOffers(apiKey = CUELINKS_API_KEY) {
  if (!apiKey) return [];
  if (!pending.has(apiKey)) {
    pending.set(apiKey, loadVerifiedOffers(apiKey).catch(() => {
      console.warn("[Cuelinks] Offer lookup failed. Skipping unverified offers.");
      return [];
    }));
  }
  return pending.get(apiKey);
}

/**
 * Product-First Verified Deals Selector
 * Returns structured, verified, active commercial stories directly anchored to live products.
 * Deduplicates to at most 1 top offer per merchant, scored via scoreOffer(), capped at 10.
 */
export async function getVerifiedProductDeals() {
  const liveOffers = await fetchLiveOffers();
  const coverage = offer => ["SG", "US", "CN", "IN", "MY", "VN"].filter(code => offer.countries.includes(code)).length;
  const sortedOffers = [...liveOffers].sort((a, b) => coverage(b) - coverage(a) || scoreOffer(b).score - scoreOffer(a).score);
  const seenMerchants = new Set();
  const verifiedDeals = [];

  for (const offer of sortedOffers) {
    // Skip evergreen CPL brochure entries unless they carry an actual time-bound promo code or expiry date
    if (offer.isCpl && !offer.coupon_code && !offer.end_date) continue;
    const title = offer.title || offer.name || "";
    if (!title || title.length < 10) continue;

    const merchant = offer.campaign_name || offer.name || "Verified Partner";
    const merchantKey = merchant.toLowerCase().trim();
    if (seenMerchants.has(merchantKey)) continue;

    const trackingUrl = offer.tracking_url;
    const parsed = inspectLink(trackingUrl);
    if (!parsed) continue;
    seenMerchants.add(merchantKey);

    // Clean headline
    let cleanTitle = title;
    if (!cleanTitle.toLowerCase().includes(merchant.toLowerCase())) {
      cleanTitle = `${merchant}: ${cleanTitle}`;
    }
    cleanTitle = cleanTitle.replace(/[^\w\s:,\.\-%–—&]/g, "").trim();

    const stableId = offer.id || merchant.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    verifiedDeals.push({
      key: `deal-campaign-${stableId}`,
      title: cleanTitle.slice(0, 110),
      productName: merchant,
      category: offer.isCpl ? "Credit Cards & Cashback" : "Product Deals & Offers",
      merchant,
      couponCode: offer.coupon_code || null,
      validUntil: offer.end_date || null,
      directUrl: trackingUrl,
      sourceName: `${merchant} Official Offers`,
      sourceUrl: "",
      affiliateCountries: offer.countries,
      summary: [offer.description || title, offer.terms].filter(Boolean).join(" ").replace(/<[^>]*>/g, " ").slice(0, 1800),
      isProductFirstDeal: true
    });

    if (verifiedDeals.length >= 10) break;
  }

  return verifiedDeals;
}
