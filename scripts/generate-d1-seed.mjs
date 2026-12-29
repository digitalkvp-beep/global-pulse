import fs from "node:fs";
import path from "node:path";

const storePath = path.join(process.cwd(), ".data", "store.json");
if (!fs.existsSync(storePath)) {
  console.error("Missing .data/store.json");
  process.exit(1);
}

const store = JSON.parse(fs.readFileSync(storePath, "utf-8"));
const esc = (val) => {
  if (val === null || val === undefined) return "NULL";
  return `'${String(val).replace(/'/g, "''")}'`;
};

const lines = [];

for (const a of store.authors || []) {
  lines.push(
    `INSERT OR REPLACE INTO authors (id, slug, name, role, bio, expertise, avatarUrl, email, twitterHandle, linkedinUrl, credentials) VALUES (${[
      esc(a.id),
      esc(a.slug),
      esc(a.name),
      esc(a.role),
      esc(a.bio),
      esc(JSON.stringify(a.expertise || [])),
      esc(a.avatarUrl),
      esc(a.email),
      esc(a.twitterHandle),
      esc(a.linkedinUrl),
      esc(a.credentials),
    ].join(", ")});`
  );
}

for (const art of store.articles || []) {
  lines.push(
    `INSERT OR REPLACE INTO articles (id, title, subtitle, slug, content, excerpt, category, tags, featuredImage, authorId, authorSlug, authorName, status, isBreaking, isFeatured, publishedAt, updatedAt, createdAt, scheduledFor, sourceUrls, sourceHash, seo, readingTimeMinutes, aiGenerated) VALUES (${[
      esc(art.id),
      esc(art.title),
      esc(art.subtitle),
      esc(art.slug),
      esc(art.content),
      esc(art.excerpt),
      esc(art.category),
      esc(JSON.stringify(art.tags || [])),
      esc(JSON.stringify(art.featuredImage || {})),
      esc(art.authorId),
      esc(art.authorSlug),
      esc(art.authorName),
      esc(art.status),
      art.isBreaking ? 1 : 0,
      art.isFeatured ? 1 : 0,
      esc(art.publishedAt),
      esc(art.updatedAt),
      esc(art.createdAt),
      esc(art.scheduledFor),
      esc(JSON.stringify(art.sourceUrls || [])),
      esc(art.sourceHash),
      esc(JSON.stringify(art.seo || {})),
      Number(art.readingTimeMinutes || 3),
      art.aiGenerated ? 1 : 0,
    ].join(", ")});`
  );
}

for (const f of store.feedSources || []) {
  lines.push(
    `INSERT OR REPLACE INTO feed_sources (id, name, url, category, enabled, lastFetchedAt) VALUES (${[
      esc(f.id),
      esc(f.name),
      esc(f.url),
      esc(f.category),
      f.enabled ? 1 : 0,
      esc(f.lastFetchedAt),
    ].join(", ")});`
  );
}

if (store.settings) {
  const s = store.settings;
  lines.push(
    `INSERT OR REPLACE INTO settings (id, keywords, excludedKeywords, maxArticlesPerRun, defaultAuthorId, autoGenerateSeo, updatedAt) VALUES ('default', ${[
      esc(JSON.stringify(s.keywords || [])),
      esc(JSON.stringify(s.excludedKeywords || [])),
      Number(s.maxArticlesPerRun || 5),
      esc(s.defaultAuthorId || "author-marcus-chen"),
      s.autoGenerateSeo ? 1 : 0,
      esc(s.updatedAt || new Date().toISOString()),
    ].join(", ")});`
  );
}

fs.writeFileSync(path.join(process.cwd(), "seed.sql"), lines.join("\n") + "\n", "utf-8");
console.log(`Generated seed.sql with ${lines.length} statements.`);
