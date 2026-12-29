const SITE_URL = "https://last-war-market.mosttafa1836.workers.dev";
const SUPABASE_URL = "https://xsuzedynojpxorrkklur.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_tUrTyrqgJapxTrbiE61q2w_lZqYUfMU";

function xmlEscape(value) {
  return String(value ?? "").replace(/[<>&'"]/g, char => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;"
  })[char]);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/sitemap.xml") return env.ASSETS.fetch(request);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    try {
      const response = await fetch(
        SUPABASE_URL + "/rest/v1/player_profiles?select=id,created_at&is_published=eq.true&order=created_at.desc",
        { headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY } }
      );
      if (!response.ok) return env.ASSETS.fetch(request);
      const listings = await response.json();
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
      return env.ASSETS.fetch(request);
    }
  }
};
