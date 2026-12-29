import { marked } from "marked";
import { CATEGORIES, type Article } from "@/types/news";
import {
  SITE_NAME,
  buildNewsArticleJsonLd,
  buildOrganizationJsonLd,
  formatDisplayDate,
  getSiteUrl,
} from "@/lib/seo";

const AMP_BOILERPLATE = `<style amp-boilerplate>body{-webkit-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-moz-animation:-amp-start 8s steps(1,end) 0s 1 normal both;-ms-animation:-amp-start 8s steps(1,end) 0s 1 normal both;animation:-amp-start 8s steps(1,end) 0s 1 normal both}@-webkit-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-moz-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-ms-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@-o-keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}@keyframes -amp-start{from{visibility:hidden}to{visibility:visible}}</style><noscript><style amp-boilerplate>body{-webkit-animation:none;-moz-animation:none;-ms-animation:none;animation:none}</style></noscript>`;

const AMP_CUSTOM_CSS = `
*{box-sizing:border-box}
body{margin:0;padding:0;background:#fcfbf8;color:#141414;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
.wrap{max-width:740px;margin:0 auto;padding:0 16px}
.hdr{background:#111;color:#fff;padding:12px 16px;border-bottom:3px solid #b91c1c}
.hdr-in{max-width:740px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{font-family:Georgia,serif;font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#fff}
.brand span{color:#ef4444}
.full-btn{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;padding:5px 10px;border:1px solid #444;border-radius:4px;color:#e5e5e5}
.nav{background:#fff;border-bottom:1px solid #e7e5e4;overflow-x:auto;white-space:nowrap;-webkit-overflow-scrolling:touch}
.nav-in{max-width:740px;margin:0 auto;padding:0 12px;display:flex;gap:4px}
.nav a{display:inline-block;padding:10px 10px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#44403c}
.nav a.active{color:#b91c1c;border-bottom:2px solid #b91c1c}
.ticker{background:#b91c1c;color:#fff;padding:8px 16px;font-size:12px;font-weight:600}
.ticker-in{max-width:740px;margin:0 auto;display:flex;align-items:center;gap:8px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.badge{background:#fff;color:#b91c1c;font-size:10px;font-weight:800;padding:2px 6px;border-radius:3px;text-transform:uppercase;flex-shrink:0}
.main{padding:18px 0 32px}
.cat-pill{display:inline-block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#b91c1c;margin-bottom:6px}
h1{font-family:Georgia,serif;font-size:28px;line-height:1.2;margin:0 0 10px;font-weight:800;color:#111}
.sub{font-size:16px;color:#44403c;line-height:1.45;margin:0 0 14px}
.meta{font-size:12px;color:#57534e;padding:10px 0;border-top:1px solid #e7e5e4;border-bottom:1px solid #e7e5e4;margin-bottom:16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.meta strong{color:#111}
.img-box{margin:0 0 16px;border-radius:8px;overflow:hidden;background:#e7e5e4}
.cap{font-size:11px;color:#57534e;padding:6px 0 0}
.prose{font-size:17px;line-height:1.72;color:#1c1917}
.prose h2{font-family:Georgia,serif;font-size:21px;margin:22px 0 10px;color:#111}
.prose h3{font-family:Georgia,serif;font-size:18px;margin:18px 0 8px;color:#111}
.prose p{margin:0 0 16px}
.prose ul,.prose ol{margin:0 0 16px;padding-left:20px}
.prose a{color:#b91c1c;text-decoration:underline}
.ad-wrap{margin:18px 0;text-align:center;min-height:100px;background:#f5f5f4;border:1px solid #e7e5e4;border-radius:6px;padding:8px}
.ad-lbl{font-size:9px;text-transform:uppercase;letter-spacing:.1em;color:#78716c;margin-bottom:4px}
.card{background:#fff;border:1px solid #e7e5e4;border-radius:8px;overflow:hidden;margin-bottom:14px}
.card-b{padding:12px 14px}
.card-t{font-family:Georgia,serif;font-size:18px;line-height:1.3;font-weight:700;margin:4px 0 6px;color:#111}
.card-d{font-size:13px;color:#57534e;margin:0 0 8px;line-height:1.45}
.card-m{font-size:11px;color:#78716c}
.sec-h{font-family:Georgia,serif;font-size:18px;font-weight:800;margin:22px 0 12px;padding-bottom:6px;border-bottom:2px solid #111}
.src-box{background:#f5f5f4;border:1px solid #e7e5e4;border-radius:8px;padding:12px 14px;margin:20px 0;font-size:12px}
.src-box a{color:#b91c1c;text-decoration:underline;word-break:break-all}
.ftr{background:#111;color:#a8a29e;padding:24px 16px;font-size:12px;text-align:center}
.ftr-links{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;margin-bottom:12px}
.ftr-links a{color:#e7e5e4}
.share-row{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 16px;align-items:center}
.share-lbl{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#57534e;margin-right:2px}
.share-wa{display:inline-block;background:#16a34a;color:#fff;font-size:12px;font-weight:700;padding:7px 12px;border-radius:6px}
.share-x{display:inline-block;background:#111;color:#fff;font-size:12px;font-weight:700;padding:7px 12px;border-radius:6px}
`;

function renderAmpShareRow(title: string, url: string): string {
  const t = encodeURIComponent(title);
  const u = encodeURIComponent(url);
  return `<div class="share-row"><span class="share-lbl">Share</span><a class="share-wa" href="https://api.whatsapp.com/send?text=${t}%20${u}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a class="share-x" href="https://twitter.com/intent/tweet?text=${t}&amp;url=${u}" target="_blank" rel="noopener noreferrer">𝕏 Share on X</a></div>`;
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function absUrl(url: string, baseUrl: string): string {
  if (!url) return `${baseUrl}/images/hero-summit.jpg`;
  return url.startsWith("http") ? url : `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
}

function sanitizeHtmlForAmp(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/\sstyle="[^"]*"/gi, "")
    .replace(/\sstyle='[^']*'/gi, "")
    .replace(/<img\s+([^>]*?)\/?\s*>/gi, (_m, attrs: string) => {
      const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
      const altMatch = attrs.match(/alt=["']([^"']*)["']/i);
      if (!srcMatch) return "";
      return `<amp-img src="${escapeHtml(srcMatch[1])}" alt="${escapeHtml(
        altMatch?.[1] || "News image"
      )}" width="800" height="450" layout="responsive"></amp-img>`;
    });
}

function renderAmpShell(params: {
  title: string;
  description: string;
  canonicalUrl: string;
  jsonLd: unknown;
  bodyHtml: string;
  activeCategory?: string;
  breakingArticle?: Article;
}): string {
  const baseUrl = getSiteUrl();
  const adsenseClient =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "ca-pub-1103646488342011";

  const navLinks = [
    `<a href="/amp"${!params.activeCategory ? ' class="active"' : ""}>Home</a>`,
    ...CATEGORIES.map(
      (c) =>
        `<a href="/amp/category/${escapeHtml(c.slug)}"${
          params.activeCategory === c.slug ? ' class="active"' : ""
        }>${escapeHtml(c.name)}</a>`
    ),
  ].join("");

  const tickerHtml = params.breakingArticle
    ? `<div class="ticker"><div class="ticker-in"><span class="badge">Breaking</span><a href="/amp/article/${escapeHtml(
        params.breakingArticle.slug
      )}">${escapeHtml(params.breakingArticle.title)}</a></div></div>`
    : "";

  return `<!doctype html>
<html ⚡ lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(params.title)}</title>
  <link rel="canonical" href="${escapeHtml(params.canonicalUrl)}">
  <meta name="viewport" content="width=device-width,minimum-scale=1,initial-scale=1">
  <meta name="description" content="${escapeHtml(params.description)}">
  <script async src="https://cdn.ampproject.org/v0.js"></script>
  <script async custom-element="amp-ad" src="https://cdn.ampproject.org/v0/amp-ad-0.1.js"></script>
  <script async custom-element="amp-analytics" src="https://cdn.ampproject.org/v0/amp-analytics-0.1.js"></script>
  ${AMP_BOILERPLATE}
  <style amp-custom>${AMP_CUSTOM_CSS}</style>
  <script type="application/ld+json">${JSON.stringify(params.jsonLd)}</script>
</head>
<body>
  <amp-analytics type="gtag" data-credentials="include">
    <script type="application/json">
      {
        "vars": {
          "gtag_id": "GTM-MB7W8TXD",
          "config": { "GTM-MB7W8TXD": { "groups": "default" } }
        }
      }
    </script>
  </amp-analytics>
  <header class="hdr">
    <div class="hdr-in">
      <a href="/amp" class="brand">${escapeHtml(SITE_NAME)}<span>.</span></a>
      <a href="${escapeHtml(params.canonicalUrl)}" class="full-btn">Full Site</a>
    </div>
  </header>
  <nav class="nav" aria-label="Categories">
    <div class="nav-in">${navLinks}</div>
  </nav>
  ${tickerHtml}
  <main class="main">
    <div class="wrap">
      ${params.bodyHtml}
      <div class="ad-wrap">
        <div class="ad-lbl">Advertisement</div>
        <amp-ad width="100vw" height="320" type="adsense" data-ad-client="${escapeHtml(
          adsenseClient
        )}" data-auto-format="rspv" data-full-width="">
          <div overflow=""></div>
        </amp-ad>
      </div>
    </div>
  </main>
  <footer class="ftr">
    <div class="ftr-links">
      <a href="${baseUrl}/about">About</a>
      <a href="${baseUrl}/editorial-policy">Editorial Policy</a>
      <a href="${baseUrl}/contact">Contact</a>
      <a href="${baseUrl}/privacy-policy">Privacy Policy</a>
      <a href="${baseUrl}/terms">Terms</a>
    </div>
    <div>&copy; ${new Date().getFullYear()} ${escapeHtml(SITE_NAME)}. AMP Mobile Edition.</div>
  </footer>
</body>
</html>`;
}

export function renderAmpArticleHtml(
  article: Article,
  related: Article[],
  breaking?: Article
): string {
  const baseUrl = getSiteUrl();
  const canonicalUrl = `${baseUrl}/article/${article.slug}`;
  const rawHtml = marked.parse(article.content || "") as string;
  const ampBody = sanitizeHtmlForAmp(rawHtml);
  const imgUrl = absUrl(article.featuredImage?.url || "", baseUrl);

  const sourcesHtml =
    article.sourceUrls?.length > 0
      ? `<div class="src-box"><strong>Sources &amp; Attribution:</strong><ul>${article.sourceUrls
          .map(
            (s) =>
              `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                s.publisher || s.title
              )}</a></li>`
          )
          .join("")}</ul></div>`
      : "";

  const relatedHtml =
    related.length > 0
      ? `<h2 class="sec-h">Related Stories</h2>${related
          .slice(0, 4)
          .map(
            (r) => `<article class="card"><div class="card-b">
              <span class="cat-pill">${escapeHtml(r.category)}</span>
              <h3 class="card-t"><a href="/amp/article/${escapeHtml(r.slug)}">${escapeHtml(
              r.title
            )}</a></h3>
              <div class="card-m">${escapeHtml(r.authorName)} · ${escapeHtml(
              formatDisplayDate(r.publishedAt)
            )}</div>
            </div></article>`
          )
          .join("")}`
      : "";

  const bodyHtml = `
    <article>
      <span class="cat-pill">${escapeHtml(article.category)}</span>
      <h1>${escapeHtml(article.title)}</h1>
      <p class="sub">${escapeHtml(article.subtitle)}</p>
      <div class="meta">
        <span>By <a href="${baseUrl}/author/${escapeHtml(
    article.authorSlug
  )}"><strong>${escapeHtml(article.authorName)}</strong></a></span>
        <span>· Published ${escapeHtml(formatDisplayDate(article.publishedAt))}</span>
        <span>· ${article.readingTimeMinutes || 3} min read</span>
      </div>
      <div class="img-box">
        <amp-img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(
    article.featuredImage?.alt || article.title
  )}" width="1200" height="675" layout="responsive"></amp-img>
        ${
          article.featuredImage?.caption
            ? `<div class="cap">${escapeHtml(article.featuredImage.caption)}</div>`
            : ""
        }
      </div>
      ${renderAmpShareRow(article.title, canonicalUrl)}
      <div class="prose">${ampBody}</div>
      ${renderAmpShareRow(article.title, canonicalUrl)}
      ${sourcesHtml}
    </article>
    ${relatedHtml}
  `;

  return renderAmpShell({
    title: `${article.seo?.metaTitle || article.title} | ${SITE_NAME}`,
    description: article.seo?.metaDescription || article.excerpt,
    canonicalUrl,
    jsonLd: buildNewsArticleJsonLd(article, null),
    bodyHtml,
    activeCategory: article.category,
    breakingArticle: breaking,
  });
}

export function renderAmpListingHtml(params: {
  pageTitle: string;
  description: string;
  canonicalUrl: string;
  articles: Article[];
  activeCategory?: string;
  breaking?: Article;
}): string {
  const baseUrl = getSiteUrl();
  const list = params.articles.slice(0, 18);
  const hero = list[0];
  const rest = list.slice(1);

  const heroHtml = hero
    ? `<article class="card">
        <a href="/amp/article/${escapeHtml(hero.slug)}">
          <amp-img src="${escapeHtml(
            absUrl(hero.featuredImage?.url || "", baseUrl)
          )}" alt="${escapeHtml(
        hero.featuredImage?.alt || hero.title
      )}" width="1200" height="675" layout="responsive"></amp-img>
        </a>
        <div class="card-b">
          <span class="cat-pill">${escapeHtml(hero.category)}</span>
          <h1 class="card-t"><a href="/amp/article/${escapeHtml(hero.slug)}">${escapeHtml(
        hero.title
      )}</a></h1>
          <p class="card-d">${escapeHtml(hero.excerpt)}</p>
          <div class="card-m">${escapeHtml(hero.authorName)} · ${escapeHtml(
        formatDisplayDate(hero.publishedAt)
      )}</div>
          ${renderAmpShareRow(hero.title, `${baseUrl}/article/${hero.slug}`)}
        </div>
      </article>`
    : `<p>No stories published yet.</p>`;

  const restHtml = rest
    .map(
      (a) => `<article class="card"><div class="card-b">
        <span class="cat-pill">${escapeHtml(a.category)}</span>
        <h2 class="card-t"><a href="/amp/article/${escapeHtml(a.slug)}">${escapeHtml(
        a.title
      )}</a></h2>
        <p class="card-d">${escapeHtml(a.excerpt)}</p>
        <div class="card-m">${escapeHtml(a.authorName)} · ${escapeHtml(
        formatDisplayDate(a.publishedAt)
      )}</div>
      </div></article>`
    )
    .join("");

  return renderAmpShell({
    title: params.pageTitle,
    description: params.description,
    canonicalUrl: params.canonicalUrl,
    jsonLd: buildOrganizationJsonLd(),
    bodyHtml: `${heroHtml}<h2 class="sec-h">Latest Dispatches</h2>${restHtml}`,
    activeCategory: params.activeCategory,
    breakingArticle: params.breaking,
  });
}
