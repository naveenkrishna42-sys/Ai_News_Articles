// TIVRA News - related stories box on article pages.
// High-performance, lightweight related stories widget (<10KB payload).
(function () {
  const box = document.getElementById("relatedArticles");
  if (!box) return;

  const legacyScript = document.querySelector('script[src*="related.js"]');
  const category = box.dataset.category || (legacyScript && legacyScript.dataset.category) || "";
  const slug = box.dataset.slug || (legacyScript && legacyScript.dataset.slug) || "";
  const limit = Number((legacyScript && legacyScript.dataset.limit) || 3) || 3;

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }
  function slugifyCategory(cat) {
    return String(cat || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  }

  fetch("/related-feed.json", { cache: "default" })
    .then((r) => r.json())
    .then((map) => {
      const catSlug = slugifyCategory(category);
      const pool = map[catSlug] || map["all"] || [];
      const picks = pool.filter((a) => !a.url.includes(slug) && a.slug !== slug).slice(0, limit);

      const SENSITIVE_CATS = ["crime-law", "wars-conflicts", "religion", "sacred-places"];
      const allowDeals = SENSITIVE_CATS.indexOf(catSlug) === -1;

      if (!picks.length && !allowDeals) { box.remove(); return; }

      let html = "";
      if (picks.length) {
        html +=
          '<div style="font-weight:800;color:#0b1220;font-size:.84rem;text-transform:uppercase;letter-spacing:1px;margin-bottom:14px;border-left:4px solid #e11d48;padding-left:10px;">Recommended Stories</div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;">' +
          picks
            .map(
              (a) => `
        <a href="${a.url}" style="display:flex;flex-direction:column;background:#fff;border:1px solid #e5e9f0;border-radius:12px;overflow:hidden;text-decoration:none;box-shadow:0 2px 6px rgba(0,0,0,0.03);transition:transform 0.2s;">
          ${a.image ? `<img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy" style="width:100%;height:120px;object-fit:cover;display:block;">` : ""}
          <span style="padding:10px 12px;font-size:.88rem;font-weight:700;color:#0b1220;line-height:1.35;">${esc(a.title)}</span>
        </a>`
            )
            .join("") +
          "</div>";
      }

      if (allowDeals) {
        const country = document.documentElement.dataset.market || "";
        const isIndia = country === "IN";

        const dealGuides = (map["deals"] || [])
          .filter((a) => a.slug !== slug && (!a.url || !a.url.includes(slug)))
          .slice(0, 2);

        const geoPills = isIndia
          ? [
              { label: "🛒 Amazon.in Lightning Deals", url: "https://www.amazon.in/gp/goldbox?tag=sirmohana-21", bg: "#e11d48" },
              { label: "⚡ Tech Under ₹499", url: "https://www.amazon.in/s?k=mobile+accessories+under+499&tag=sirmohana-21", bg: "#0369a1" },
              { label: "💳 Check AU Bank card terms", url: "https://linksredirect.com/?cid=316413&subid=tivra_related&source=api&url=https%3A%2F%2Fcconboarding.au.bank.in%2Fauccself%2F", bg: "#7c3aed" },
            ]
          : [
              { label: "🛒 Amazon.com Today's Deals", url: "https://www.amazon.com/gp/goldbox", bg: "#e11d48" },
              { label: "⭐ Amazon Bestsellers", url: "https://www.amazon.com/gp/bestsellers", bg: "#0369a1" },
              { label: "✈️ Trip.com Flight & Hotel Deals", url: "https://linksredirect.com/?cid=316413&subid=tivra_related&source=api&url=https%3A%2F%2Fwww.trip.com", bg: "#0284c7" },
            ];

        html +=
          '<div class="reader-perks-box" style="margin-top:26px;padding:18px 20px;background:#ffffff;border:1px solid #e2e8f0;border-left:4px solid #e11d48;border-radius:0 12px 12px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04);">' +
          '<div style="font-weight:800;color:#be123c;font-size:.82rem;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">🔥 Verified Deals &amp; Reader Perks</div>' +
          (dealGuides.length
            ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:14px;">' +
              dealGuides
                .map(
                  (d) => `<a href="${esc(d.url)}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;text-decoration:none;color:#0b1220;font-size:.86rem;font-weight:700;line-height:1.35;">${d.image ? `<img src="${esc(d.image)}" alt="" loading="lazy" style="width:52px;height:40px;object-fit:cover;border-radius:6px;flex-shrink:0;">` : ""}<span>${esc(d.title)}</span></a>`
                )
                .join("") +
              "</div>"
            : "") +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;">' +
          geoPills
            .filter(p => p.url.includes("linksredirect.com") ? p.markets?.split(",").includes(country)
              : country === "IN" || (country === "US" && document.documentElement.dataset.usTag))
            .map(p => p.url.startsWith("https://www.amazon.com/") ? { ...p,
              url: p.url + "?tag=" + encodeURIComponent(document.documentElement.dataset.usTag) } : p)
            .map(
              (p) => `<a href="${p.url}" target="_blank" rel="nofollow sponsored noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;background:${p.bg};color:#ffffff;font-weight:700;font-size:.84rem;text-decoration:none;padding:9px 15px;border-radius:8px;"><span>${p.label}</span></a>`
            )
            .join("") +
          "</div>" +
          '<p style="font-size:.73rem;color:#64748b;margin:10px 0 0;line-height:1.4;">As an affiliate and partner, TIVRA News earns from qualifying purchases and verified referrals.</p>' +
          "</div>";
      }

      if (!html) { box.remove(); return; }
      box.innerHTML = html;
    })
    .catch(() => {
      // Fallback if needed
      box.remove();
    });
})();
