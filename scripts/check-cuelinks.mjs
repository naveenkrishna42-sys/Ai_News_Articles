// Run after article generation. Only hashes of public merchant URLs and
// verification dates are persisted. Never request an affiliate redirect.
import fs from "node:fs";
import { inspectLink, linkKey } from "./lib/campaign-policy.mjs";

const token = process.env.CUELINKS_API_KEY?.trim() || process.env.CUELINKS_BEARER_TOKEN?.trim();
if (!token) {
  console.warn("Cuelinks verification skipped: no API token");
  process.exit(0);
}
const file = "data/cuelinks-checks.json";
const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
const checks = {};
const targets = new Map();
const pages = ["tools.html", "index.html", "related.js", ...fs.readdirSync("articles")
  .filter(f => f.endsWith(".html")).sort().reverse().map(f => "articles/" + f)];
for (const page of pages) {
  for (const [, raw] of fs.readFileSync(page, "utf8").matchAll(/(?:href=|url:\s*)["'](https:\/\/linksredirect\.com[^"']+)["']/gi)) {
    const parsed = inspectLink(raw);
    if (parsed) targets.set(linkKey(parsed.target), parsed.target);
  }
}
let stopped = false;
let requests = 0;
const today = new Date().toISOString().slice(0, 10);
const ordered = [...targets].sort(([a], [b]) => (previous[a]?.date || "").localeCompare(previous[b]?.date || ""));
for (const [hash, url] of ordered) {
  const last = previous[hash];
  if (last) checks[hash] = last;
  if (stopped || requests >= 80 || (last && Date.now() - Date.parse(last.date) < 3 * 86400000)) continue;
  try {
    requests++;
    const res = await fetch("https://developers.cuelinks.com/pub_api/v3/links/convert", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Token " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ url: url.href, channel_id: 316413 })
    });
    if (!res.ok) {
      console.warn("Cuelinks check HTTP", res.status);
      if ([401, 403, 429].includes(res.status)) stopped = true;
      continue;
    }
    const {data} = await res.json();
    if (typeof data?.affiliated !== "boolean") continue;
    checks[hash] = { date: today, affiliated: data.affiliated };
    if (!data.affiliated) console.log("Not affiliated:", url.hostname);
  } catch { console.warn("Cuelinks check unavailable for", url.hostname); }
}
const result = Object.values(checks);
console.log("Merchant URLs:", targets.size, "verified:", result.filter(v => v.affiliated).length,
  "unaffiliated:", result.filter(v => !v.affiliated).length, "unknown:", targets.size - result.length);
if (result.length) fs.writeFileSync(file, JSON.stringify(checks, null, 2) + "\n");
