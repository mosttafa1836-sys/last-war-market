const SITE_URL = "https://last-war-market.mosttafa1836.workers.dev";
const SUPABASE_URL = "https://xsuzedynojpxorrkklur.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_tUrTyrqgJapxTrbiE61q2w_lZqYUfMU";

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: "Bearer " + SUPABASE_ANON_KEY
};

function xmlEscape(value) {
  return String(value ?? "").replace(/[<>&'"]/g, char => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;"
  })[char]);
}
function htmlEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
async function getPublicListings() {
  const response = await fetch(
    SUPABASE_URL + "/rest/v1/player_profiles?select=id,created_at&is_published=eq.true&is_sold=eq.false&order=created_at.desc",
    { headers }
  );
  if (!response.ok) throw new Error("Sitemap data unavailable");
  return response.json();
}
async function renderListingPage(request, env, id) {
  const query = new URLSearchParams({
    select: "id,name,server,power,base_level,price,price_currency,images,image_url,created_at",
    id: "eq." + id,
    is_published: "eq.true",
    is_sold: "eq.false",
    limit: "1"
  });
  const api = await fetch(SUPABASE_URL + "/rest/v1/player_profiles?" + query.toString(), { headers });
  if (!api.ok) return new Response("Listing temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  const rows = await api.json();
  const listing = Array.isArray(rows) ? rows[0] : null;
  if (!listing) return new Response("Listing not found", { status: 404, headers: { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" } });

  const canonical = SITE_URL + "/?listing=" + encodeURIComponent(listing.id);
  const title = (listing.name || "Last War account") + " | Server " + (listing.server || "—") + " | Last War Market";
  const description = ("Last War account for sale on server " + (listing.server || "unspecified") +
    ". Power " + (listing.power ?? "unspecified") + "M, HQ level " +
    (listing.base_level ?? "unspecified") + ". Contact Last War Market to request a purchase.").slice(0, 300);
  const assetRequest = new Request(new URL("/", request.url), {
    method: "GET",
    headers: request.headers
  });
  const asset = await env.ASSETS.fetch(assetRequest);
  if (!asset.ok) return asset;
  let html = await asset.text();

  html = html.replace(/<title>[^<]*<\/title>/i, "<title>" + htmlEscape(title) + "</title>");
  html = html.replace(/<meta name="description"[^>]*>/i,
    '<meta name="description" content="' + htmlEscape(description) + '">');
  html = html.replace(/<link rel="canonical"[^>]*>/i,
    '<link rel="canonical" href="' + htmlEscape(canonical) + '">');
  html = html.replace(/<meta property="og:title"[^>]*>/i,
    '<meta property="og:title" content="' + htmlEscape(title) + '">');
  html = html.replace(/<meta property="og:description"[^>]*>/i,
    '<meta property="og:description" content="' + htmlEscape(description) + '">');
  html = html.replace(/<meta property="og:url"[^>]*>/i,
    '<meta property="og:url" content="' + htmlEscape(canonical) + '">');

  const images = Array.isArray(listing.images) && listing.images.length
    ? listing.images : (listing.image_url ? [listing.image_url] : []);
  const summary = '<section id="seoListingSummary" aria-label="Listing details" style="max-width:1100px;margin:18px auto;padding:18px;border:1px solid #c8def2;border-radius:16px;background:#fff;color:#123b63;font-family:Arial,sans-serif;line-height:1.7">' +
    (images[0] ? '<img src="' + htmlEscape(images[0]) + '" alt="' + htmlEscape(listing.name || "Last War account") + '" style="width:100%;max-height:340px;object-fit:contain;border-radius:12px;background:#edf6ff">' : "") +
    '<h1>' + htmlEscape(listing.name || "Last War account") + '</h1>' +
    '<p>Server: ' + htmlEscape(listing.server || "—") + ' · Power: ' + htmlEscape(listing.power ?? "—") + 'M · HQ: ' + htmlEscape(listing.base_level ?? "—") + '</p>' +
    (listing.price ? '<p>Price: ' + htmlEscape(listing.price) + " " + htmlEscape(listing.price_currency || "USD") + '</p>' : "") +
    '<p>Purchase requests are handled securely by Last War Market administration.</p></section>';
  html = html.replace('<main class="wrap">', '<main class="wrap">' + summary);
  const structured = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": listing.name || "Last War account",
    "description": description,
    "url": canonical,
    "image": images,
    "offers": listing.price ? {
      "@type": "Offer",
      "price": String(listing.price).replace(/,/g, ""),
      "priceCurrency": listing.price_currency || "USD",
      "availability": "https://schema.org/InStock",
      "url": canonical
    } : undefined
  };
  html = html.replace("</head>", '<script type="application/ld+json">' +
    JSON.stringify(structured).replace(/</g, "\\u003c") + "</script>\n</head>");

  return new Response(request.method === "HEAD" ? null : html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=UTF-8",
      "Cache-Control": "public, max-age=120, s-maxage=120",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/sitemap.xml") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
      }
      try {
        const listings = await getPublicListings();
        const entries = [
          { loc: SITE_URL + "/", lastmod: new Date().toISOString().slice(0, 10), priority: "1.0" },
          ...(Array.isArray(listings) ? listings : []).map(item => ({
            loc: SITE_URL + "/?listing=" + encodeURIComponent(item.id),
            lastmod: item.created_at ? new Date(item.created_at).toISOString().slice(0, 10) : "",
            priority: "0.7"
          }))
        ];
        const body = '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          entries.map(item => "  <url>\n" +
            "    <loc>" + xmlEscape(item.loc) + "</loc>\n" +
            (item.lastmod ? "    <lastmod>" + item.lastmod + "</lastmod>\n" : "") +
            "    <changefreq>weekly</changefreq>\n" +
            "    <priority>" + item.priority + "</priority>\n" +
            "  </url>").join("\n") +
          "\n</urlset>";
        return new Response(request.method === "HEAD" ? null : body, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=UTF-8",
            "Cache-Control": "public, max-age=300, s-maxage=300",
            "X-Content-Type-Options": "nosniff"
          }
        });
      } catch {
        return new Response("Sitemap temporarily unavailable", { status: 503, headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
      }
    }
    const listingId = url.searchParams.get("listing");
    if (listingId && /^[0-9a-f-]{36}$/i.test(listingId) && (request.method === "GET" || request.method === "HEAD")) {
      try { return await renderListingPage(request, env, listingId); }
      catch { return env.ASSETS.fetch(request); }
    }
    const assetResponse = await env.ASSETS.fetch(request);
    if (url.searchParams.has("admin") || url.searchParams.has("account") || url.searchParams.has("add")) {
      const privateHeaders = new Headers(assetResponse.headers);
      privateHeaders.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(assetResponse.body, { status: assetResponse.status, statusText: assetResponse.statusText, headers: privateHeaders });
    }
    return assetResponse;
  }
};
