import { createHash } from "node:crypto";
export const linkKey = url => createHash("sha256").update(url.href).digest("hex");
// Check the wrapper locally. Following a tracking redirect can record a click.
const unavailable = new Set([
  "flipkart.com", "fkrt.it", "croma.com", "ncl.com", "ajio.com", "udemy.com",
  "1mg.com", "myntra.com", "zurichkotak.com", "agoda.com", "amazon.in",
  "hostinger.com", "choicehotels.com", "reliancedigital.in", "bluehost.in",
  "appsumo.com", "cashify.in", "linksredirect.com", "clnk.in", "cuelinks.com"
]);

export function inspectLink(raw) {
  try {
    const link = new URL(raw.replaceAll("&amp;", "&"));
    const params = link.searchParams;
    if (link.origin !== "https://linksredirect.com" || link.pathname !== "/" ||
        link.username || link.password || params.get("cid") !== "316413" ||
        params.getAll("cid").length !== 1 || params.getAll("url").length !== 1) return null;
    const target = new URL(params.get("url"));
    if (target.protocol !== "https:" || target.username || target.password || target.port) return null;
    const host = target.hostname.replace(/\.$/, "");
    if ([...unavailable].some(d => host === d || host.endsWith("." + d))) return null;
    return { link, target };
  } catch { return null; }
}

export function verifyOffer(offer, campaign, now = new Date()) {
  if (!campaign || !offer?.campaign_id || String(campaign.id) !== String(offer.campaign_id) ||
      !["open", "approved"].includes(campaign.access_status) || offer.status !== "live" ||
      !campaign.platforms?.allowed?.includes("Web") || !campaign.platforms.allowed.includes("Mobile Web") ||
      !campaign.media?.allowed?.includes("Text Link") || !campaign.media.allowed.includes("Deals") ||
      campaign.media.disallowed?.some(x => ["Text Link", "Deals"].includes(x)) ||
      campaign.platforms.disallowed?.some(x => ["Web", "Mobile Web"].includes(x))) return null;
  const today = new Date(+now + 19800000).toISOString().slice(0, 10);
  if (!Number.isFinite(Date.parse(offer.start_date)) || !Number.isFinite(Date.parse(offer.end_date)) ||
      offer.start_date.slice(0, 10) > today || offer.end_date.slice(0, 10) < today) return null;
  const parsed = inspectLink(offer.tracking_url);
  if (!parsed) return null;
  const { link, target } = parsed;
  const domain = campaign.domain?.toLowerCase().replace(/^www\./, "");
  if (!domain || !(target.hostname === domain || target.hostname.endsWith("." + domain))) return null;
  if (campaign.deeplink_allowed !== true && target.href !== campaign.url) return null;
  const countries = [...new Set((campaign.countries || []).map(c => c.iso).filter(c => /^[A-Z]{2}$/.test(c)))];
  if (!countries.length) return null;
  link.searchParams.delete("subid");
  if (campaign.sub_ids_allowed === true) link.searchParams.set("subid", "tivra_offer_" + offer.id);
  return { ...offer, tracking_url: link.href, countries, socialAllowed: campaign.social_media_publishers_allowed === true &&
    campaign.media.allowed.includes("Social Media") && !campaign.media.disallowed?.includes("Social Media") };
}

export async function loadVerifiedOffers(apiKey, request = fetch, now = new Date()) {
  if (!apiKey) return [];
  async function read(path) {
    const response = await request("https://developers.cuelinks.com/pub_api/v3/" + path, {
      headers: { Authorization: "Token " + apiKey }, redirect: "error", signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("Cuelinks HTTP " + response.status);
    return (await response.json()).data;
  }
  const offers = await read("offers?channel_id=316413&per_page=100");
  // Include merchants serving the leading browser markets even when the
  // newest offers are concentrated in India. Still verify each campaign.
  const priority = new Set();
  if (offers.length >= 50) {
    for (const id of [199, 233, 48, 159]) {
      try {
        const campaigns = await read("campaigns?access_status=open&country_id=" + id + "&per_page=100&sort=epc_7d&order=desc");
        for (const row of campaigns) priority.add(row.id);
      } catch (error) {
        if (/HTTP (401|403|429)/.test(error.message)) throw error;
      }
    }
    offers.sort((a,b) => Number(priority.has(b.campaign_id)) - Number(priority.has(a.campaign_id)));
  }
  const details = new Map();
  const verified = [];
  for (const offer of offers) {
    if (!/^\d+$/.test(offer.campaign_id) || !inspectLink(offer.tracking_url)) continue;
    if (!details.has(offer.campaign_id)) {
      if (details.size >= 20) break;
      try {
        details.set(offer.campaign_id, await read("campaigns/" + offer.campaign_id));
      } catch (error) {
        if (/HTTP (401|403|429)/.test(error.message)) {
          console.warn(error.message + " — ending campaign checks");
          break;
        }
        details.set(offer.campaign_id, null);
      }
    }
    const eligible = verifyOffer(offer, details.get(offer.campaign_id), now);
    if (eligible) verified.push(eligible);
    if (new Set(verified.map(o => o.campaign_id)).size >= 10) break;
  }
  console.log("[Cuelinks] Checked", details.size, "campaigns,", verified.length, "eligible offers");
  return verified;
}

// Applied to existing articles as well as future pages. Leave editorial and
// direct Amazon Associates URLs untouched. Do not replace a merchant with a rival.
export function allowedLink(href, checks, today) {
  const parsed = inspectLink(href);
  if (!parsed) return false;
  const record = checks[linkKey(parsed.target)];
  const age = Date.parse(today) - Date.parse(record?.date);
  return record?.affiliated === true && /^[A-Z]{2}(,[A-Z]{2})*$/.test(record.markets || "") &&
    age >= 0 && age <= 7 * 86400000;
}

export function filterPage(html, checks, today = new Date(Date.now() + 19800000).toISOString().slice(0, 10)) {
  // Older pages guessed the country from language and rewrote links a second time.
  return html.replace(/(var isIndia = tz === "Asia\/Kolkata"[^;]+;\s*)if \(!isIndia\)/g,
    '$1if (!document.documentElement.hasAttribute("data-market") && !isIndia)')
    .replace(/<a\b([^>]*?\bhref=["'](https?:\/\/(?:linksredirect\.com|clnk\.in)\/[^"']*)["'][^>]*)>([\s\S]*?)<\/a>/gi,
    (original, attrs, href, text) => {
      if (!allowedLink(href, checks, today)) return "";
      const expiry = attrs.match(/data-offer-end="(\d{4}-\d{2}-\d{2})"/)?.[1];
      if (expiry && expiry < today) return "";
      if (/Original source|Read the original report/i.test(text)) return "";
      const approved = checks[linkKey(inspectLink(href).target)].markets.split(",");
      const declared = attrs.match(/data-markets="([^"]*)"/)?.[1]?.split(",");
      const markets = approved.filter(country => !declared || declared.includes(country));
      if (!markets.length) return "";
      const cleaned = attrs.replace(/\sdata-markets="[^"]*"/g, "");
      return '<a' + cleaned + ' data-markets="' + markets.join(",") + '">' + text + '</a>';
    });
}
