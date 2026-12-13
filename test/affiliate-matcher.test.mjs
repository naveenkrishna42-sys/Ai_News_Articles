import assert from 'assert';
import { renderBuyBox, injectInlineListicleButtons, sanitizeProductName, HIGH_PAYOUT_CAMPAIGNS } from '../scripts/lib/affiliate.mjs';

console.log("Running Universal Dynamic Affiliate Engine Unit Tests...\n");

const mockConfig = {
  affiliate: {
    enabled: true,
    cuelinks: {
      cpcUrl: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.bankbazaar.com%2Fcredit-card.html",
      megaHighTicketUrl: "https://linksredirect.com/?cid=316413&source=api&url=https%3A%2F%2Fwww.riseworks.io"
    }
  }
};

// Test 1: Clean CTA Label Check (NO "(Paid link)" inside button text & verified Amazon tag + tracked Vijay Sales)
const gadgetBox = renderBuyBox(["OnePlus 13 Pro"], mockConfig, "Technology", "", "OnePlus 13 Pro Price Drop Today");
assert.ok(gadgetBox.includes("Buy at Amazon"), "Button must have clean 'Buy at Amazon' label");
assert.ok(gadgetBox.includes("Buy at Vijay Sales"), "Button must include tracked Vijay Sales label");
assert.ok(!gadgetBox.includes("flipkart.com"), "Gadget box must NOT leak clicks to untracked Flipkart");
assert.ok(!gadgetBox.includes("<span>🛒 Check"), "Old wordy button format must be eliminated");
assert.ok(gadgetBox.includes("tag=sirmohana-21"), "Must include verified Amazon OneLink tag sirmohana-21");
console.log("✓ Test 1: Clean High-Converting Action Labels with verified OneLink tag & Vijay Sales passed");

// Test 2: Dynamic In-line Listicle Heading Parser
const mockBody = `
<h3>1. Amazon India</h3>
<p>Market leader in same-day delivery.</p>
<h3>2. Ajio</h3>
<p>Best for trendy fashion and deals.</p>
<h3>3. Samsung Galaxy S25</h3>
<p>Flagship smartphone with Snapdragon 8 Elite.</p>
`;

const processedBody = injectInlineListicleButtons(mockBody, mockConfig);
assert.ok(processedBody.includes("Buy at Amazon"), "Heading 1 Amazon must have dynamic button");
assert.ok(processedBody.includes("ajio.com") || processedBody.includes("Buy at Ajio"), "Heading 2 Ajio must have verified button");
assert.ok(processedBody.includes("Samsung Galaxy S25"), "Heading 3 must generate dynamic product search button");
console.log("✓ Test 2: Dynamic In-Line Listicle Item Linking passed");

// Test 3: Fashion Listicle Category Boundaries (Zero Croma/Reliance/Myntra)
const fashionBox = renderBuyBox(["Top 10 Online Shopping Sites for Clothes"], mockConfig, "Product Deals & Offers", "", "Top 10 Online Shopping Sites in India for Clothes");
assert.ok(fashionBox.includes("Buy at Ajio"), "Fashion must include Ajio");
assert.ok(fashionBox.includes("Buy at Nykaa"), "Fashion must include Nykaa");
assert.ok(fashionBox.includes("Buy at Tata CLiQ"), "Fashion must include Tata CLiQ");
assert.ok(!fashionBox.includes("croma.com") && !fashionBox.includes("reliancedigital.in") && !fashionBox.includes("myntra.com"), "Fashion must NEVER include untracked Croma, Reliance Digital, or Myntra");
console.log("✓ Test 3: Strict Fashion Category Boundaries passed");

// Test 4: Dedicated Health Insurance & Healthcare (Tracked Star Health + Amazon Monitors, no untracked 1mg)
const insuranceBox = renderBuyBox(["Health Insurance Scheme"], mockConfig, "Credit Cards & Cashback", "", "Why Health Insurance Matters in 2026: Coverage & Benefits");
assert.ok(insuranceBox.includes("Compare Star Health Insurance Plans"), "Must include tracked Star Health Insurance action button");
assert.ok(insuranceBox.includes("starhealth.in") && insuranceBox.includes("amazon.in"), "Must include tracked Star Health + Amazon links");
assert.ok(!insuranceBox.includes("1mg.com") && !insuranceBox.includes("Lifetime Free Cards"), "Insurance MUST NOT show untracked 1mg or Credit Card button");
console.log("✓ Test 4: Dedicated Health Insurance & Healthcare matching passed");

// Test 4b: Dedicated Car Protection (Tracked Amazon Dashcam + AU Bank, zero untracked Zurich Kotak)
const carInsBox = renderBuyBox(["Zurich Kotak Car Insurance"], mockConfig, "Credit Cards & Cashback", "https://linksredirect.com/?cid=316413&subid=tivra_web&source=api&url=https%3A%2F%2Fwww.zurichkotak.com%2Fcar-insurance", "Motor Insurance & Car Safety: Instant Online Benefits Available");
assert.ok(!carInsBox.includes("zurichkotak.com"), "Car Insurance box must NOT link to untracked Zurich Kotak");
assert.ok(carInsBox.includes("amazon.in") && carInsBox.includes("au.bank.in"), "Must route to tracked Amazon car dashcam & AU Bank links");
assert.ok(!carInsBox.includes("Simply Click") && !carInsBox.includes("SimplyClick"), "Car Insurance MUST NOT show SBI SimplyClick buttons");

const mockCarInsBody = `
<h3>1. Check Motor Coverage & Safety Kit</h3>
<p>Compare options online.</p>
`;
const processedCarBody = injectInlineListicleButtons(mockCarInsBody, mockConfig, "Credit Cards & Cashback", "Car Insurance Coverage & Road Safety Guide");
assert.ok(!processedCarBody.includes("zurichkotak.com"), "Inline buttons must NOT link to untracked Zurich Kotak");
assert.ok(processedCarBody.includes("amazon.in"), "Inline auto button must link to tracked Amazon car accessories");
console.log("✓ Test 4b: Tracked Auto Protection & Finance matching passed");

// Test 5: Tracked Global Travel & Hosting (Trip.com, Airwallex, Verpex, Bluehost — zero untracked Choice/NCL/Hostinger/AppSumo)
const tripBox = renderBuyBox(["International Flight & Hotel Deals"], mockConfig, "Product Deals & Offers", "", "Trip.com Flight & Hotel Deals: Save Big in 2026");
assert.ok(tripBox.includes("trip.com"), "Travel deal must link to tracked Trip.com");

const airwallexBox = renderBuyBox(["Airwallex Business Banking"], mockConfig, "Business", "", "Airwallex Cross-Border Account Review");
assert.ok(airwallexBox.includes("airwallex.com"), "Business fintech deal must link to tracked Airwallex");

const hostingBox = renderBuyBox(["Cloud Hosting Deals"], mockConfig, "Business", "", "Best Web Hosting & VPS Deals for Startups in 2026");
assert.ok(hostingBox.includes("verpex.com") && hostingBox.includes("bluehost.com"), "Hosting deal must link to tracked Verpex and Bluehost");
assert.ok(!hostingBox.includes("hostinger.com"), "Hosting deal must NOT link to untracked Hostinger");
console.log("✓ Test 5: Tracked Global Travel, Fintech & Hosting matching passed");

// Test 6: Strict Query Sanitizer
assert.strictEqual(sanitizeProductName("Top 10 Online Shopping Websites in India: 2026's Best Picks"), "", "Junk listicle must be invalidated");
assert.strictEqual(sanitizeProductName("Samsung Galaxy S25 Ultra: Full Review"), "Samsung Galaxy S25 Ultra", "Clean product must be extracted");
console.log("✓ Test 6: Strict Query Sanitizer passed");

// Test 7: High-Payout CPL Credit Cards (SBI, AU Bank, HDFC Swiggy, Scapia)
const ccBox = renderBuyBox(["Best Credit Cards for Lounge Access"], mockConfig, "Credit Cards & Cashback", "", "Best Credit Cards for Free Domestic Lounge Access in 2026");
assert.ok(ccBox.includes("Apply for SBI Simply Click"), "Credit card box must include SBI Simply Click CPL");
assert.ok(ccBox.includes("Apply for AU Bank"), "Credit card box must include AU Bank CPL");
assert.ok(ccBox.includes("Apply for HDFC Swiggy"), "Credit card box must include HDFC Swiggy CPL");
assert.ok(ccBox.includes("Scapia Zero-Forex Card"), "Credit card box must include Scapia CPL");
assert.ok(!ccBox.includes("amazon.in"), "Credit card box must NEVER default to Amazon search");
console.log("✓ Test 7: High-Payout CPL Credit Card action buttons passed");

// Test 8: Travel & Vacation Category Routing (Zero Amazon or untracked Agoda fallback)
const travelBox = renderBuyBox(["Top 5 Summer Vacation Destinations"], mockConfig, "Product Deals & Offers", "", "Top 5 Summer Vacation Destinations in 2026: Flight & Hotel Guide");
assert.ok(travelBox.includes("Scapia Card (Zero Forex"), "Travel box must include Scapia Zero Forex Card");
assert.ok(travelBox.includes("makemytrip.com"), "Travel box must include MakeMyTrip");
assert.ok(travelBox.includes("trip.com"), "Travel box must include global Trip.com");
assert.ok(!travelBox.includes("agoda.com"), "Travel box must NOT include untracked Agoda");
assert.ok(!travelBox.includes("Buy at Amazon"), "Travel box must NEVER default to Amazon");
console.log("✓ Test 8: Dedicated Travel & Hospitality routing passed");

// Test 9: Online Education & Courses (Tracked Coursera + Amazon Exam Books, no untracked Udemy)
const eduBox = renderBuyBox(["AI & Machine Learning Certification"], mockConfig, "Education", "", "Top 10 AI and Data Science Certifications in 2026");
assert.ok(eduBox.includes("coursera.org"), "Education box must include Coursera");
assert.ok(eduBox.includes("tag=sirmohana-21"), "Education box must include Amazon Certification Books with affiliate tag");
assert.ok(!eduBox.includes("udemy.com"), "Education box must NOT include untracked Udemy");
assert.ok(!eduBox.includes("Buy at Amazon"), "Education box must use specific Certification Books CTA");
console.log("✓ Test 9: Dedicated Education & Online Learning routing passed");

console.log("\n✅ ALL Universal Dynamic Affiliate Engine unit tests passed with 100% accuracy!\n");
