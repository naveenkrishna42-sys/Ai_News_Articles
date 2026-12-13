
export function normalizeInlineMarkdown(html = "") {
  if (!html || typeof html !== "string") return "";
  return html.replace(/\*\*([^*<\n]{1,120}?)\*\*/g, "<strong>$1</strong>");
}

export function getAuthorPersona(category = "") {
  const cat = (category || "").toLowerCase();
  if (cat.includes("deal") || cat.includes("gadget") || cat.includes("tech") || cat.includes("phone")) {
    return { 
      name: "TIVRA News Tech Desk", 
      title: "Technology Curation & Gadget Research",
      bio: "Focusing on consumer electronics, hardware specifications, benchmark analysis, and verified pricing trends."
    };
  }
  if (cat.includes("business") || cat.includes("market") || cat.includes("credit card") || cat.includes("bank") || cat.includes("finance")) {
    return { 
      name: "TIVRA News Business Desk", 
      title: "Markets & Consumer Finance Curation",
      bio: "Focusing on market indices, banking products, regulatory notifications, and structured consumer financial literacy."
    };
  }
  if (cat.includes("health") || cat.includes("science")) {
    return { 
      name: "TIVRA News Science & Health Desk", 
      title: "Science & Health Curation",
      bio: "Reporting on public health announcements, medical research papers, space missions, and peer-reviewed scientific studies."
    };
  }
  return { 
    name: "TIVRA News Editorial Desk", 
    title: "News Summaries & Briefings",
    bio: "Curating and summarizing major national, international, and regional developments from accredited wire agencies."
  };
}

// TIVRA News &mdash; article page template.
// Self-contained HTML (inline CSS) so every article renders perfectly forever,
// independent of future site-css changes. Carries the exact markers
// build-index.mjs parses: <title>, meta description, first <img>,
// "📅 YYYY-MM-DD" and "📂 Category".

export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 70)
    .replace(/-$/, "");
}

export function cleanText(str = "") {
  return String(str || "")
    .replace(/&amp;amp;/g, "&")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/â˜…/g, "★")
    .replace(/âœ…/g, "✅")
    .replace(/âš\u00A0ï¸\u008F|âš\u00A0ï¸|âš\s*ï¸|âš/g, "⚠️");
}

export function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/**
 * buildHeroCredit &mdash; format credit line for hero image.
 * Accepts either:
 *   - string: plain credit text ("Pexels", "Wikimedia...", "")
 *   - object: {provider, author, license, sourceUrl}
 * Returns figcaption inner HTML (may include <a> tag if sourceUrl exists).
 */
export function buildHeroCredit(heroCredit) {
  // String case: keep exact existing behavior unchanged
  if (typeof heroCredit === "string" || !heroCredit) {
    const credit = heroCredit;
    if (credit && credit.startsWith("Wikimedia")) {
      return `Photo: ${escapeHtml(credit)}`;
    } else if (credit) {
      return `Representative image · ${escapeHtml(credit)} (free license)`;
    } else {
      return "Representative image";
    }
  }

  // Object case: {provider, author, license, sourceUrl}
  if (typeof heroCredit === "object") {
    const { provider, author, license, sourceUrl } = heroCredit;
    
    // Build credit text: "Photo: {author / }{provider} ({license})"
    let creditText = "Photo: ";
    if (author) {
      creditText += escapeHtml(author) + " / ";
    }
    creditText += escapeHtml(provider || "");
    if (license) {
      creditText += ` (${escapeHtml(license)})`;
    }

    // If sourceUrl exists, wrap in link so credit is CC-compliant
    if (sourceUrl) {
      return `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer nofollow">${creditText}</a>`;
    }
    return creditText;
  }

  // Fallback (shouldn't happen)
  return "Representative image";
}

/**
 * renderComparisonTable &mdash; HTML for a gadget comparison / ranking spec table.
 * Accepts an array of rows in either shape:
 *   - two-column comparison: {label, valueA, valueB}
 *   - single-column ranking:  {label, value}
 * Shape is auto-detected from the first row (does it have a "valueA" key?).
 * Any null/undefined/empty value renders as a muted em-dash, never a blank
 * cell and never the literal strings "null"/"undefined". Colours reuse the
 * site palette already defined in this file's <style> block: #0b1220
 * (dark heading text), #e11d48 (accent), #e2e8f0 (borders), #64748b (muted
 * text) &mdash; no new colours introduced.
 *
 * Mobile: the wrapper scrolls horizontally below the table's natural width
 * (overflow-x:auto) rather than reflowing into stacked cards, so a
 * two-column table never overflows a narrow (e.g. 360px) viewport &mdash; it just
 * becomes swipeable, and the max-width matches the site's existing
 * `.wrap{max-width:840px}` convention.
 *
 * This function is intentionally NOT wired into renderArticlePage()'s
 * signature &mdash; callers concatenate its output into bodyHtml themselves.
 */

/**
 * specTableHasData &mdash; true if at least one row has a real, non-null value.
 * A pre-launch story (e.g. "Vivo T5x 5G launches tomorrow") legitimately
 * confirms nothing yet, so the accuracy rule ("null if unsure") correctly
 * nulls every single row &mdash; the caller should check this BEFORE calling
 * renderComparisonTable() and skip the table entirely rather than publish
 * an all-dashes table that reads as broken even though it's technically
 * honest. See buildAwaitingSpecsNotice() for the replacement copy.
 */
export function specTableHasData(specRows) {
  if (!Array.isArray(specRows)) return false;
  return specRows.some((row) => {
    if (!row) return false;
    const vals = "valueA" in row ? [row.valueA, row.valueB] : [row.value];
    return vals.some((v) => v !== null && v !== undefined && String(v).trim() !== "");
  });
}

// Honest replacement for an all-null spec table &mdash; same visual weight as the
// site's existing amber `.notice` box (see renderArticlePage below), so it
// reads as an intentional editorial note, not a rendering failure.
//
// When the model has real, reported/leaked highlights to share (e.g. "an
// expected periscope camera"), pass them as `highlights` &mdash; they're rendered
// as a real paragraph ABOVE the notice, so the reader gets substance instead
// of just an apology for missing data. `highlights` is optional; omitting it
// (or passing empty/null) falls back to the notice alone, unchanged from the
// original single-line version.
export function buildAwaitingSpecsNotice(highlights) {
  const highlightsHtml = highlights && String(highlights).trim()
    ? `<p>${escapeHtml(String(highlights).trim())}</p>`
    : "";
  return `${highlightsHtml}<div style="margin:20px 0;padding:14px 18px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:.9rem;color:#92400e;">Official specifications haven't been confirmed yet &mdash; this article will be updated with full details once they're announced. Check the source report below for the latest.</div>`;
}

export function renderComparisonTable(specRows, labelA = "Device A", labelB = "Device B") {
  if (!Array.isArray(specRows) || specRows.length === 0) return "";

  const isComparison = Object.prototype.hasOwnProperty.call(specRows[0] || {}, "valueA");

  const cell = (v) => {
    if (v === null || v === undefined || v === "") {
      return `<span style="color:#64748b">&mdash;</span>`;
    }
    return escapeHtml(String(v));
  };

  const thStyle = `padding:10px 14px;text-align:left;font-size:.72rem;font-weight:800;text-transform:uppercase;letter-spacing:.6px;color:#fff;background:#0b1220;border-bottom:2px solid #e11d48;white-space:nowrap;`;
  const tdLabelStyle = `padding:10px 14px;font-weight:700;color:#0b1220;border-bottom:1px solid #e2e8f0;white-space:nowrap;`;
  const tdValStyle = `padding:10px 14px;color:#334155;border-bottom:1px solid #e2e8f0;`;

  const headHtml = isComparison
    ? `<tr><th style="${thStyle}">Spec</th><th style="${thStyle}">${escapeHtml(labelA)}</th><th style="${thStyle}">${escapeHtml(labelB)}</th></tr>`
    : `<tr><th style="${thStyle}">Spec</th><th style="${thStyle}">Value</th></tr>`;

  const bodyHtml = specRows
    .map((row) => {
      const label = `<td style="${tdLabelStyle}">${escapeHtml(row.label || "")}</td>`;
      if (isComparison) {
        return `<tr>${label}<td style="${tdValStyle}">${cell(row.valueA)}</td><td style="${tdValStyle}">${cell(row.valueB)}</td></tr>`;
      }
      return `<tr>${label}<td style="${tdValStyle}">${cell(row.value)}</td></tr>`;
    })
    .join("");

  return `<div style="max-width:840px;margin:20px auto;overflow-x:auto;border:1px solid #e2e8f0;border-radius:10px;">
<table style="width:100%;min-width:480px;border-collapse:collapse;font-size:.92rem;background:#fff;">
<thead>${headHtml}</thead>
<tbody>${bodyHtml}</tbody>
</table>
</div>`;
}

const LOGO_SVG = `<svg viewBox="0 0 210 44" width="150" height="32" aria-label="TIVRA News" role="img"><text x="0" y="27" font-family="Arial,Helvetica,sans-serif" font-size="27" font-weight="800" letter-spacing="2" fill="#f8fafc">T<tspan fill="#e11d48">I</tspan>VRA</text><polyline points="2,36 42,36 50,29 58,41 64,36 118,36" fill="none" stroke="#e11d48" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="118" cy="36" r="2.6" fill="#e11d48"/><text x="128" y="39" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="600" letter-spacing="4" fill="#94a3b8">NEWS</text></svg>`;

export function renderArticlePage({
  title,
  description,
  category,
  date,          // YYYY-MM-DD
  heroImage,
  heroCredit,    // "Pexels" | "Pixabay" | "" OR {provider, author, license, sourceUrl}
  keyPoints,     // string[]
  bodyHtml,      // <h2>/<h3>/<p> content from the model
  sourceName,
  sourceUrl,
  youtubeId,     // optional
  slug,
  adsensePublisherId, // optional
  adsenseAdSlot,      // optional
  siteUrl = "",       // absolute origin for canonical/OG/JSON-LD
  extraJsonLd = [],    // optional array of extra schema.org objects (e.g.
                        // Product+Review for gadget comparisons) rendered as
                        // additional <script type="application/ld+json">
                        // tags alongside the NewsArticle block below.
}) {
  const cleanTitle = cleanText(title);
  const safeTitle = escapeHtml(cleanTitle);
  const attrTitle = cleanTitle.replace(/"/g, "&quot;");
  const cleanDesc = cleanText(description);
  const safeDesc = escapeHtml(cleanDesc).slice(0, 300);
  const attrDesc = cleanDesc.replace(/"/g, "&quot;").slice(0, 300);
  const catSlug = slugify(category);
  const year = date.slice(0, 4);
  const cleanSlug = String(slug || "").replace(/\.html$/i, "");
  const pageUrl = siteUrl ? `${siteUrl}/articles/${cleanSlug}` : "";
  const isCommercial = new Set([
    "Product Deals & Offers",
    "Gadget Comparisons",
    "Credit Cards & Cashback",
    "AI Tips & Tools"
  ]).has(category);

  const isoDate = date.includes("T") ? date : `${date}T06:00:00+05:30`;
  const authorPersona = getAuthorPersona(category);

  // NewsArticle structured data &mdash; what search engines and Google Discover
  // read. Built with JSON.stringify so titles with quotes can't break it.
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: cleanTitle.slice(0, 110),
    description: cleanDesc,
    image: heroImage ? [heroImage] : undefined,
    datePublished: isoDate,
    dateModified: isoDate,
    articleSection: category,
    author: [
      {
        "@type": "Person",
        name: authorPersona.name,
        jobTitle: authorPersona.title,
        url: `${siteUrl || "https://tivranews.com"}/about.html`
      }
    ],
    publisher: {
      "@type": "NewsMediaOrganization",
      name: "TIVRA News",
      url: siteUrl || "https://tivranews.com",
      logo: siteUrl ? {
        "@type": "ImageObject",
        url: `${siteUrl}/logo.svg`,
        width: 600,
        height: 60
      } : undefined,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": pageUrl || undefined
    },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", ".keypoints", ".body p:first-of-type"]
    }
  });

  // Extra structured-data blocks (Product+Review for comparisons/rankings).
  // Each entry is JSON.stringify'd independently so one bad object can't
  // break the others; falsy entries are skipped silently.
  const extraJsonLdHtml = (extraJsonLd || [])
    .filter(Boolean)
    .map((obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`)
    .join("\n");

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": siteUrl || "https://tivranews.com" },
      { "@type": "ListItem", "position": 2, "name": category || "News", "item": `${siteUrl || "https://tivranews.com"}/category.html?cat=${catSlug}` },
      { "@type": "ListItem", "position": 3, "name": attrTitle, "item": pageUrl || undefined }
    ]
  };

  const socialMeta = `
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<meta name="news_keywords" content="${escapeHtml(category)}, breaking news, India news, latest updates">
<meta property="og:type" content="article">
<meta property="og:site_name" content="TIVRA News">
<meta property="og:title" content="${attrTitle}">
<meta property="og:description" content="${attrDesc}">
${heroImage ? `<meta property="og:image" content="${escapeHtml(heroImage)}">` : ""}
${pageUrl ? `<meta property="og:url" content="${escapeHtml(pageUrl)}">\n<link rel="canonical" href="${escapeHtml(pageUrl)}">` : ""}
<meta property="article:published_time" content="${isoDate}">
<meta property="article:modified_time" content="${isoDate}">
<meta property="article:section" content="${escapeHtml(category)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attrTitle}">
<meta name="twitter:description" content="${attrDesc}">
${heroImage ? `<meta name="twitter:image" content="${escapeHtml(heroImage)}">` : ""}
<script type="application/ld+json">${jsonLd}</script>
<script type="application/ld+json">${JSON.stringify(breadcrumbJsonLd)}</script>
${extraJsonLdHtml}`;

  const hasAds = adsensePublisherId && !adsensePublisherId.startsWith("ca-pub-000") && !adsensePublisherId.includes("X");
  const adsHead = hasAds
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsensePublisherId}" crossorigin="anonymous"></script>`
    : "";
  const adBlock = hasAds && adsenseAdSlot
    ? `<div style="margin:32px 0;text-align:center;min-height:90px;"><ins class="adsbygoogle" style="display:block;text-align:center;" data-ad-layout="in-article" data-ad-format="fluid" data-ad-client="${adsensePublisherId}" data-ad-slot="${adsenseAdSlot}"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`
    : "";

  const keyPointsHtml = (keyPoints || []).filter(Boolean).length
    ? `<div class="keypoints"><div class="kp-head">Key points</div><ul>${keyPoints
        .filter(Boolean)
        .map((p) => `<li>${normalizeInlineMarkdown(escapeHtml(p))}</li>`)
        .join("")}</ul></div>`
    : "";

  const videoHtml = youtubeId
    ? `<div style="margin:30px 0;position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:10px;"><iframe src="https://www.youtube.com/embed/${youtubeId}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:none;" allowfullscreen loading="lazy" title="Related video coverage"></iframe></div>`
    : "";

  const ytSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent(title)}`;
  const gnSearch = `https://news.google.com/search?q=${encodeURIComponent(title)}`;
  const credit = heroCredit ? `<figcaption>${buildHeroCredit(heroCredit)}</figcaption>` : `<figcaption>Representative image</figcaption>`;

  const showTelegramBanner = String(process.env.TELEGRAM_ENABLED || "").toLowerCase() === "true";
  const telegramBannerHtml = !showTelegramBanner ? "" : (isCommercial ? `  <div class="telegram-alert-banner" style="margin:20px 0 24px;padding:14px 18px;background:linear-gradient(135deg,#0b1220 0%,#1e293b 100%);border-radius:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,0.06);border-left:4px solid #229ED9;">
    <div style="display:flex;align-items:center;gap:10px;">
      <span style="font-size:1.3rem;">⚡</span>
      <div>
        <div style="font-weight:800;font-size:.88rem;color:#38bdf8;letter-spacing:0.5px;text-transform:uppercase;">Verified Deals &amp; Handpicked Discounts</div>
        <div style="font-size:.8rem;color:#cbd5e1;">Get instant price-drop alerts &amp; verified offers directly on Telegram</div>
      </div>
    </div>
    <a href="https://t.me/tivranews_official" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#229ED9;color:#ffffff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 16px;border-radius:6px;white-space:nowrap;transition:background 0.2s;">
      <span>Join @tivranews_official &rarr;</span>
    </a>
  </div>` : `  <div class="telegram-alert-banner" style="margin:20px 0 24px;padding:14px 18px;background:linear-gradient(135deg,#0b1220 0%,#1e293b 100%);border-radius:10px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,0.06);border-left:4px solid #e11d48;">
    <div style="display:flex;align-items:center;gap:10px;">
      <span style="font-size:1.3rem;">📢</span>
      <div>
        <div style="font-weight:800;font-size:.88rem;color:#fb7185;letter-spacing:0.5px;text-transform:uppercase;">TIVRA News Alerts &amp; Breaking Updates</div>
        <div style="font-size:.8rem;color:#cbd5e1;">Get real-time news alerts, verified reports, and daily briefings on Telegram</div>
      </div>
    </div>
    <a href="https://t.me/tivranews_official" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:#e11d48;color:#ffffff;font-weight:700;font-size:.84rem;text-decoration:none;padding:8px 16px;border-radius:6px;white-space:nowrap;transition:background 0.2s;">
      <span>Join @tivranews_official &rarr;</span>
    </a>
  </div>`);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta name="cuelinks-verification" content="VERIFY-CL-DVXQNX8G">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safeTitle}</title>
<meta name="description" content="${safeDesc}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">${socialMeta}
${adsHead}
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#f7f8fa;color:#1e293b;line-height:1.75}
a{color:#be123c}
header.masthead{background:#0b1220;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}
header.masthead a.logo{display:inline-flex;align-items:center;text-decoration:none}
header.masthead a.home{color:#94a3b8;text-decoration:none;font-size:.85rem;white-space:nowrap}
header.masthead a.home:hover{color:#fff}
nav.catbar{background:#111a2e;padding:9px 20px;display:flex;gap:18px;overflow-x:auto;white-space:nowrap}
nav.catbar a{color:#94a3b8;text-decoration:none;font-size:.78rem;text-transform:uppercase;letter-spacing:.6px;font-weight:600}
nav.catbar a:hover{color:#fb7185}
.wrap{max-width:840px;margin:28px auto;padding:0 18px}
.crumb{font-size:.78rem;color:#64748b;margin-bottom:14px}
.crumb a{color:#be123c;text-decoration:none}
.cat-pill{display:inline-block;background:#fff1f2;color:#be123c;font-size:.72rem;font-weight:700;text-transform:uppercase;letter-spacing:.6px;padding:4px 11px;border-radius:999px;margin-bottom:12px}
h1{font-size:clamp(1.5rem,4vw,2.15rem);font-weight:800;color:#0b1220;line-height:1.22;letter-spacing:-.4px;margin-bottom:12px}
.meta{font-size:.82rem;color:#64748b;margin-bottom:20px;display:flex;gap:14px;flex-wrap:wrap;align-items:center}
.meta a{color:#be123c;text-decoration:none;font-weight:600}
figure.hero{margin:0 0 8px}
figure.hero img{width:100%;max-height:440px;object-fit:cover;border-radius:12px;background:#e2e8f0}
figure.hero figcaption{font-size:.72rem;color:#94a3b8;margin-top:6px}
.keypoints{background:#fff;border:1px solid #e2e8f0;border-left:4px solid #e11d48;border-radius:0 12px 12px 0;padding:18px 22px;margin:26px 0}
.keypoints .kp-head{font-size:.8rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#be123c;margin-bottom:10px}
.keypoints ul{margin:0 0 0 18px;color:#334155;font-size:.95rem}
.keypoints li{margin-bottom:7px}
.body{font-size:1.05rem;color:#334155}
.body h2{font-size:1.35rem;color:#0b1220;font-weight:800;margin:30px 0 12px;letter-spacing:-.3px}
.body h3{font-size:1.12rem;color:#0b1220;font-weight:700;margin:24px 0 10px}
.body p{margin-bottom:18px}
.srcbox{margin:34px 0 0;padding:18px 20px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;font-size:.88rem;color:#475569}
.srcbox .s-head{font-weight:800;color:#0b1220;font-size:.8rem;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px}
.srcbox a{color:#be123c;text-decoration:none;font-weight:600}
.srcbox .links{display:flex;gap:16px;flex-wrap:wrap;margin-top:8px}
.related{margin-top:36px}
.notice{margin-top:26px;padding:14px 18px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:.8rem;color:#92400e}
footer.site{background:#0b1220;color:#94a3b8;text-align:center;padding:26px 18px;margin-top:52px;font-size:.82rem}
footer.site a{color:#64748b;text-decoration:none;margin:0 9px}
footer.site a:hover{color:#e2e8f0}
</style>
<link rel="preconnect" href="https://images.pexels.com">
<link rel="preconnect" href="https://images.unsplash.com">
<link rel="alternate" type="application/rss+xml" title="TIVRA News RSS Feed" href="/feed.xml">

<!-- OneSignal Web Push Notification SDK -->
<script src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js" defer></script>
<script>
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  OneSignalDeferred.push(async function(OneSignal) {
    await OneSignal.init({
      appId: "1b5c7d03-1d30-4fd4-89d2-3421c9bbf457",
    });
    try { OneSignal.Slidedown.promptPush(); } catch(e) {}
  });
</script>

<!-- Google Reader Revenue Manager -->
<script async type="application/javascript" src="https://news.google.com/swg/js/v1/swg-basic.js"></script>
<script>
  (self.SWG_BASIC = self.SWG_BASIC || []).push( basicSubscriptions => {
    basicSubscriptions.init({
      type: "NewsArticle",
      isPartOfType: ["Product"],
      isPartOfProductId: "CAow3tjHDA:openaccess",
      clientOptions: { theme: "light", lang: "en" },
    });
  });
</script>
</head>
<body>
<header class="masthead">
  <a href="/" class="logo" aria-label="TIVRA News home">${LOGO_SVG}</a>
  <a href="/" class="home">&larr; Home</a>
</header>
<nav class="catbar">
  <a href="/">Home</a>
  <a href="/tools.html">🧮 Tools</a>
  <a href="/category.html?cat=top-stories">Top Stories</a>
  <a href="/category.html?cat=india">India</a>
  <a href="/category.html?cat=world">World</a>
  <a href="/category.html?cat=business">Business</a>
  <a href="/category.html?cat=sports">Sports</a>
  <a href="/category.html?cat=entertainment">Entertainment</a>
  <a href="/category.html?cat=technology">Technology</a>
  <a href="/archive.html">Archive</a>
</nav>
<div class="wrap">
  <div class="crumb"><a href="/">Home</a> &rsaquo; <a href="/category.html?cat=${catSlug}">${escapeHtml(category)}</a></div>
  <span class="cat-pill">${escapeHtml(category)}</span>
  <h1>${safeTitle}</h1>
  <div class="meta">
    <span>✍️ By ${escapeHtml(authorPersona.name)}</span>
    <span>📅 ${date}</span>
    <span>📂 ${escapeHtml(category)}</span>
    ${sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer nofollow">Original source &#8599;</a>` : ""}
  </div>
  ${heroImage ? `<figure class="hero"><img src="${heroImage.replace(/&amp;/g, '&').replace(/w=[0-9]+/, 'w=1200').replace(/h=[0-9]+/, 'h=675')}" alt="${safeTitle}" width="1200" height="675">${credit}</figure>` : ""}
  ${keyPointsHtml}
  ${telegramBannerHtml}
  <div class="body">
${normalizeInlineMarkdown(bodyHtml)}
  </div>
  ${adBlock}
  ${videoHtml}
  <div class="srcbox">
    <div class="s-head">Verify this story</div>
    Based on reporting by ${escapeHtml(sourceName || "wire agencies")}. Summarized with AI assistance and curated for quick reading.
    <div class="links">
      ${sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer nofollow">Read the original report</a>` : ""}
      <a href="${gnSearch}" target="_blank" rel="noopener noreferrer nofollow">More coverage on Google News</a>
      <a href="${ytSearch}" target="_blank" rel="noopener noreferrer nofollow">Watch on YouTube</a>
    </div>
  </div>
  <div class="author-box" style="margin:26px 0;padding:18px 20px;background:#fff;border:1px solid #e2e8f0;border-left:4px solid #be123c;border-radius:0 12px 12px 0;">
    <div style="font-size:.74rem;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#be123c;margin-bottom:4px;">Published by</div>
    <div style="font-weight:800;font-size:1.02rem;color:#0b1220;">${escapeHtml(authorPersona.name)}</div>
    <div style="font-size:.8rem;color:#64748b;font-weight:600;margin-bottom:8px;">${escapeHtml(authorPersona.title)}</div>
    <p style="font-size:.88rem;color:#475569;margin-bottom:8px;line-height:1.5;">${escapeHtml(authorPersona.bio)}</p>
    <div style="font-size:.76rem;color:#94a3b8;">
      Summarized with AI assistance in strict compliance with our <a href="/editorial-policy.html" style="color:#be123c;font-weight:600;">Editorial Policy</a>. Spot a factual error? <a href="/contact.html" style="color:#be123c;font-weight:600;">Submit a correction</a>.
    </div>
  </div>
  <div class="related" id="relatedArticles" data-category="${catSlug}" data-slug="${escapeHtml(slug)}"></div>
  <div class="notice">Curated by TIVRA News. Summarized with AI assistance from publicly available news reporting. See our <a href="/disclaimer.html" style="color:#92400e;font-weight:700;">Disclaimer</a> and <a href="/editorial-policy.html" style="color:#92400e;font-weight:700;">Editorial Policy</a>.</div>
</div>
<footer class="site">
  <div style="margin-bottom:8px;">
    <a href="/about.html">About</a><a href="/contact.html">Contact</a><a href="/tools.html">Tools</a><a href="/archive.html">Archive</a><a href="/privacy.html">Privacy</a><a href="/cookie-policy.html">Cookies</a><a href="/terms.html">Terms</a><a href="/disclaimer.html">Disclaimer</a><a href="/editorial-policy.html">Editorial Policy</a><a href="/dmca.html">DMCA</a><a href="/affiliate-disclosure.html">Affiliate Disclosure</a><a href="/sitemap-index.xml">Sitemap</a>
  </div>
  <div>&copy; ${year} TIVRA News &mdash; Trusted Insights, Verified Reports &amp; Alerts.</div>
</footer>
<script src="/related.js" defer></script>
<script>
(function(){
  try {
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    var lang = (navigator.language || "").toUpperCase();
    var isIndia = tz === "Asia/Kolkata" || tz === "Asia/Calcutta" || lang.endsWith("-IN");
    if (!isIndia) {
      var links = document.querySelectorAll('a[href*="amazon.in"]');
      for (var i = 0; i < links.length; i++) {
        var h = links[i].href.replace(/https?:\\/\\/(www\\.)?amazon\\.in/i, "https://www.amazon.com");
        if (h.indexOf("mobile+accessories+under+499") !== -1) {
          h = h.replace("mobile+accessories+under+499", "tech+accessories+deals");
          links[i].innerHTML = "<span>⚡ Top Tech Accessories</span>";
        }
        links[i].href = h;
      }
      var inDomains = ["flipkart.com","vijaysales.com","tatacliq.com","ajio.com","myntra.com","nykaa.com","firstcry.com","1mg.com","starhealth.in","zurichkotak.com","sbicard.com","au.bank.in","hdfc.bank.in","axis.bank.in","scapia.cards","gokiwi.in","kotak811.com","bobcard.in","makemytrip.com","goibibo.com","cleartrip.com","boat-lifestyle.com","healthkart.com","lenovo.com/in","store.acer.com/en-in","bluehost.in","biba.in","libas.in","chumbak.com","sugarcosmetics.com","aldoshoes.in","akasaair.com","airindia.com","buyindusvalley.in","thewalletstore.in","railyatri.in","krvvy.com","plumgoodness.com","pepejeans.in","zanducare.com","gharsoaps.shop","earthrhythm.com","palmonas.com","kindlife.in","sleepwell.com"];
      var allLinks = document.querySelectorAll('a[data-geo="IN"], a[href*="linksredirect.com"]');
      for (var j = 0; j < allLinks.length; j++) {
        var el = allLinks[j];
        var raw = el.getAttribute("href") || "";
        try { raw = decodeURIComponent(raw).toLowerCase(); } catch(e) { raw = raw.toLowerCase(); }
        var hide = el.getAttribute("data-geo") === "IN";
        if (!hide) {
          for (var k = 0; k < inDomains.length; k++) {
            if (raw.indexOf(inDomains[k]) !== -1) { hide = true; break; }
          }
          if (!hide && /\.in(?:\/|\?|#|$)/.test(raw) && raw.indexOf("amazon.in") === -1) hide = true;
        }
        if (hide) {
          el.style.display = "none";
          el.setAttribute("data-geo-hidden", "1");
        }
      }
      var boxes = document.querySelectorAll(".buybox, .top-deal-bar");
      for (var b = 0; b < boxes.length; b++) {
        var vis = boxes[b].querySelectorAll('a:not([data-geo-hidden="1"])');
        if (vis.length === 0) boxes[b].style.display = "none";
      }
    }
  } catch(e) {}
})();
</script>
</body>
</html>`;
}
