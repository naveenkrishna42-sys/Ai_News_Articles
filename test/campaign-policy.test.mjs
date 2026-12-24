import test from "node:test";
import assert from "node:assert/strict";
import { inspectLink, filterPage, verifyOffer, loadVerifiedOffers, linkKey } from "../scripts/lib/campaign-policy.mjs";
import { verifyNoCuelinksLeak, verifyAndHealDealLink } from "../scripts/lib/deals-engine.mjs";
import { convertLinkToCuelinks } from "../scripts/lib/cuelinks-sync.mjs";
import worker from "../src/index.js";

test("market routing uses Cloudflare country, permits evergreen links and rejects expired offers", async () => {
  const original = globalThis.HTMLRewriter;
  const handlers = new Map();
  globalThis.HTMLRewriter = class {
    on(name, handler) { handlers.set(name, handler); return this; }
    transform(response) { return response; }
  };
  try {
    for (const country of ["US", "SG", "CN", "IN", "MY", undefined]) {
      const request = new Request("https://tivranews.com/articles/example");
      request.cf = {country};
      const res = await worker.fetch(request, {ASSETS:{fetch:async()=>new Response("<html></html>")}}, {});
      assert.match(res.headers.get("Cache-Control"), /no-store/);
      for (const end of [null, "2001-01-01", "2099-12-31"]) {
        let removed = false;
        handlers.get("a[data-markets]").element({
          getAttribute:name=>name === "data-markets" ? "US,SG,MY" : end, remove(){removed=true;}
        });
        assert.equal(removed, !["US","SG","MY"].includes(country) || end === "2001-01-01");
      }
    }
  } finally { globalThis.HTMLRewriter = original; }
});

const target = new URL("https://shop.example/item?id=1&size=2");
const url = "https://linksredirect.com/?cid=316413&source=api&url=" + encodeURIComponent(target.href);
const offer = { id: 42, campaign_id: 7, status: "live", start_date: "2026-12-01", end_date: "2026-12-24", tracking_url: url };
const campaign = { id: 7, domain: "shop.example", access_status: "open", sub_ids_allowed: true,
  countries: [{iso:"IN"}], deeplink_allowed: true, platforms: {allowed:["Web","Mobile Web"]},
  media: {allowed:["Text Link","Deals"], disallowed:["Social Media"]} };
const now = new Date("2026-12-24T07:00Z");

test("campaign checks preserve the exact target, check dates and enforce permission", async () => {
  const seen = [];
  const result = await loadVerifiedOffers("test", async path => {
    seen.push(path);
    return {ok:true, json:async () => ({data:path.includes("offers?") ? [offer,offer] : campaign})};
  }, now);
  assert.equal(seen.length, 2);
  assert.equal(result[0].socialAllowed, false);
  assert.equal(inspectLink(result[0].tracking_url).target.href, target.href);
  assert.match(result[0].tracking_url, /subid=tivra_offer_42/);
  for (const change of [{access_status:"pending"},{media:{}},{countries:[]},{domain:"other.example"},{deeplink_allowed:false}])
    assert.equal(verifyOffer(offer, {...campaign,...change}, now), null);
  assert.equal(verifyOffer(offer, campaign, new Date("2026-12-24T19:00Z")), null);
  assert.equal(inspectLink(url.replace("316413","316411")), null);
  assert.equal(inspectLink(url + "&url=other"), null);
});

test("old pages keep only confirmed destinations and independent sources", () => {
  const link = '<a href="' + url.replaceAll("&","&amp;") + '">Offer</a>';
  const source = '<a href="https://example.org/">Original source</a>';
  const checks = {[linkKey(target)]: {date:"2026-12-23", affiliated:true, markets:"SG,US"}};
  assert.equal(filterPage(link + source + link.replace("Offer","Original source"), checks, "2026-12-24"), link.replace('>Offer',' data-markets="SG,US">Offer') + source);
  assert.equal(filterPage(link.replace("<a ", '<a data-markets="IN" '), checks, "2026-12-24"), "");
  assert.equal(filterPage(link.replace("<a ", '<a data-markets="US,IN" '), checks, "2026-12-24"), link.replace('>Offer',' data-markets="US">Offer'));
  assert.deepEqual(verifyOffer(offer, {...campaign,countries:[{iso:"US"}]}, now).countries, ["US"]);
  assert.equal(filterPage(link, {}, "2026-12-24"), "");
  assert.equal(filterPage(link, checks, "2027-01-01"), "");
  checks[linkKey(target)].affiliated = false;
  assert.equal(filterPage(link, checks, "2026-12-24"), "");
});

test("redirect checks never create clicks and an unaffiliated API redirect is rejected", async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async path => {
    calls.push(path);
    return {ok:true, json:async () => ({data:{affiliated:false, tracking_url:url}})};
  };
  try {
    await verifyAndHealDealLink({buyUrl:url});
    assert.equal(await verifyNoCuelinksLeak(url), true);
    assert.equal(await convertLinkToCuelinks(target.href, false, "test"), "");
    assert.deepEqual(calls, ["https://developers.cuelinks.com/pub_api/v3/links/convert"]);
  } finally { globalThis.fetch = original; }
});
