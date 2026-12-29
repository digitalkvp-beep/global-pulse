import { getAuthors, getPublishedArticles, getWebStories } from "@/lib/repository";
import { getSiteUrl } from "@/lib/seo";
import { CATEGORIES } from "@/types/news";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const baseUrl = getSiteUrl();
  const [articles, authors, webStories] = await Promise.all([
    getPublishedArticles(),
    getAuthors(),
    getWebStories(100),
  ]);

  const staticPaths = [
    { path: "/", priority: "1.0", changefreq: "hourly" },
    { path: "/web-stories", priority: "0.9", changefreq: "hourly" },
    { path: "/about", priority: "0.6", changefreq: "monthly" },
    { path: "/editorial-policy", priority: "0.6", changefreq: "monthly" },
    { path: "/contact", priority: "0.5", changefreq: "monthly" },
    { path: "/privacy-policy", priority: "0.4", changefreq: "yearly" },
    { path: "/terms", priority: "0.4", changefreq: "yearly" },
  ];

  const urls = [
    ...staticPaths.map(
      (s) => `
  <url>
    <loc>${escapeXml(`${baseUrl}${s.path}`)}</loc>
    <changefreq>${s.changefreq}</changefreq>
    <priority>${s.priority}</priority>
  </url>`
    ),
    ...CATEGORIES.map(
      (c) => `
  <url>
    <loc>${escapeXml(`${baseUrl}/category/${c.slug}`)}</loc>
    <changefreq>hourly</changefreq>
    <priority>0.8</priority>
  </url>`
    ),
    ...authors.map(
      (a) => `
  <url>
    <loc>${escapeXml(`${baseUrl}/author/${a.slug}`)}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`
    ),
    ...articles.map(
      (a) => `
  <url>
    <loc>${escapeXml(`${baseUrl}/article/${a.slug}`)}</loc>
    <lastmod>${new Date(a.updatedAt || a.publishedAt).toISOString()}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>`
    ),
    ...webStories.map(
      (ws) => `
  <url>
    <loc>${escapeXml(`${baseUrl}/web-stories/${ws.slug}`)}</loc>
    <lastmod>${new Date(ws.publishedAt).toISOString()}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    },
  });
}
