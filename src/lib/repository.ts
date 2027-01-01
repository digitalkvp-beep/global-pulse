import fs from "node:fs";
import path from "node:path";
import { getD1Database, type D1Database } from "@/lib/cloudflare/d1";
import {
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreListCollection,
  firestoreSetDoc,
  isFirebaseRestConfigured,
} from "@/lib/firebase/rest";
import {
  SEED_ARTICLES,
  SEED_AUTHORS,
  SEED_FEED_SOURCES,
  SEED_SETTINGS,
} from "@/lib/seed-data";
import {
  computeMaterialContentHash,
  computeWebStoryContentHash,
  validatePublicationGate,
  validateWebStoryPublicationGate,
} from "@/lib/seo-gate";
import {
  CATEGORIES,
  type Article,
  type ArticleStatus,
  type Author,
  type AutomationSettings,
  type CategorySlug,
  type DashboardStats,
  type FeedSource,
  type WebStory,
} from "@/types/news";

interface LocalStore {
  articles: Article[];
  authors: Author[];
  feedSources: FeedSource[];
  settings: AutomationSettings;
  webStories?: WebStory[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const STORE_PATH = path.join(DATA_DIR, "store.json");

let memoryStore: LocalStore | null = null;

function readLocalStore(): LocalStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw) as LocalStore;
      return { ...parsed, webStories: parsed.webStories ?? [] };
    }
    const initial: LocalStore = {
      articles: SEED_ARTICLES,
      authors: SEED_AUTHORS,
      feedSources: SEED_FEED_SOURCES,
      settings: SEED_SETTINGS,
      webStories: [],
    };
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), "utf-8");
    return initial;
  } catch {
    if (!memoryStore) {
      memoryStore = {
        articles: [...SEED_ARTICLES],
        authors: [...SEED_AUTHORS],
        feedSources: [...SEED_FEED_SOURCES],
        settings: { ...SEED_SETTINGS },
        webStories: [],
      };
    }
    return memoryStore;
  }
}

function writeLocalStore(store: LocalStore): void {
  memoryStore = store;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // Fallback to in-memory store on read-only / edge runtimes
  }
}

function parseD1Article(row: Record<string, unknown>): Article {
  const parsedSeo = JSON.parse(String(row.seo || "{}")) as Article["seo"] & {
    attestations?: Article["attestations"];
  };
  const { attestations, ...seo } = parsedSeo;
  return {
    id: String(row.id),
    title: String(row.title),
    subtitle: String(row.subtitle || ""),
    slug: String(row.slug),
    content: String(row.content || ""),
    excerpt: String(row.excerpt || ""),
    category: row.category as CategorySlug,
    tags: JSON.parse(String(row.tags || "[]")),
    featuredImage: JSON.parse(String(row.featuredImage || "{}")),
    authorId: String(row.authorId),
    authorSlug: String(row.authorSlug),
    authorName: String(row.authorName),
    status: row.status as ArticleStatus,
    isBreaking: Boolean(row.isBreaking),
    isFeatured: Boolean(row.isFeatured),
    publishedAt: String(row.publishedAt),
    updatedAt: String(row.updatedAt),
    createdAt: String(row.createdAt),
    scheduledFor: row.scheduledFor ? String(row.scheduledFor) : undefined,
    sourceUrls: JSON.parse(String(row.sourceUrls || "[]")),
    sourceHash: row.sourceHash ? String(row.sourceHash) : undefined,
    seo,
    attestations,
    readingTimeMinutes: Number(row.readingTimeMinutes || 3),
    aiGenerated: Boolean(row.aiGenerated),
    views: Number(row.views || 0),
  };
}

function parseD1Author(row: Record<string, unknown>): Author {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    role: String(row.role),
    bio: String(row.bio),
    expertise: JSON.parse(String(row.expertise || "[]")),
    avatarUrl: String(row.avatarUrl),
    email: String(row.email),
    twitterHandle: row.twitterHandle ? String(row.twitterHandle) : undefined,
    linkedinUrl: row.linkedinUrl ? String(row.linkedinUrl) : undefined,
    credentials: String(row.credentials),
  };
}

async function d1UpsertArticle(db: D1Database, a: Article): Promise<void> {
  await db
    .prepare(
      `INSERT INTO articles (
        id, title, subtitle, slug, content, excerpt, category, tags,
        featuredImage, authorId, authorSlug, authorName, status,
        isBreaking, isFeatured, publishedAt, updatedAt, createdAt,
        scheduledFor, sourceUrls, sourceHash, seo, readingTimeMinutes, aiGenerated
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        title=excluded.title, subtitle=excluded.subtitle, slug=excluded.slug,
        content=excluded.content, excerpt=excluded.excerpt, category=excluded.category,
        tags=excluded.tags, featuredImage=excluded.featuredImage,
        authorId=excluded.authorId, authorSlug=excluded.authorSlug, authorName=excluded.authorName,
        status=excluded.status, isBreaking=excluded.isBreaking, isFeatured=excluded.isFeatured,
        publishedAt=excluded.publishedAt, updatedAt=excluded.updatedAt,
        scheduledFor=excluded.scheduledFor, sourceUrls=excluded.sourceUrls,
        sourceHash=excluded.sourceHash, seo=excluded.seo,
        readingTimeMinutes=excluded.readingTimeMinutes, aiGenerated=excluded.aiGenerated`
    )
    .bind(
      a.id,
      a.title,
      a.subtitle,
      a.slug,
      a.content,
      a.excerpt,
      a.category,
      JSON.stringify(a.tags),
      JSON.stringify(a.featuredImage),
      a.authorId,
      a.authorSlug,
      a.authorName,
      a.status,
      a.isBreaking ? 1 : 0,
      a.isFeatured ? 1 : 0,
      a.publishedAt,
      a.updatedAt,
      a.createdAt,
      a.scheduledFor ?? null,
      JSON.stringify(a.sourceUrls),
      a.sourceHash ?? null,
      JSON.stringify(
        a.attestations ? { ...a.seo, attestations: a.attestations } : a.seo
      ),
      a.readingTimeMinutes,
      a.aiGenerated ? 1 : 0
    )
    .run();
}

export async function getAuthors(): Promise<Author[]> {
  const d1 = await getD1Database();
  if (d1) {
    const { results } = await d1.prepare("SELECT * FROM authors").all<Record<string, unknown>>();
    return results.length > 0 ? results.map(parseD1Author) : SEED_AUTHORS;
  }
  if (isFirebaseRestConfigured()) {
    const items = await firestoreListCollection<Author>("authors");
    return items.length > 0 ? items : SEED_AUTHORS;
  }
  return readLocalStore().authors;
}

export async function getAuthorBySlug(slug: string): Promise<Author | null> {
  const authors = await getAuthors();
  return authors.find((a) => a.slug === slug) ?? null;
}

export async function getAllArticles(status?: ArticleStatus): Promise<Article[]> {
  const d1 = await getD1Database();
  if (d1) {
    const stmt = status
      ? d1.prepare("SELECT * FROM articles WHERE status = ? ORDER BY updatedAt DESC").bind(status)
      : d1.prepare("SELECT * FROM articles ORDER BY updatedAt DESC");
    const { results } = await stmt.all<Record<string, unknown>>();
    return results.map(parseD1Article);
  }

  let list: Article[];
  if (isFirebaseRestConfigured()) {
    list = await firestoreListCollection<Article>("articles");
  } else {
    list = readLocalStore().articles;
  }

  const filtered = status ? list.filter((a) => a.status === status) : list;
  return [...filtered].sort((a, b) =>
    (b.updatedAt || "").localeCompare(a.updatedAt || "")
  );
}

export async function getPublishedArticles(options?: {
  category?: CategorySlug;
  search?: string;
  limit?: number;
  authorSlug?: string;
}): Promise<Article[]> {
  const all = await getAllArticles("published");
  let items = all;

  if (options?.category) {
    items = items.filter((a) => a.category === options.category);
  }
  if (options?.authorSlug) {
    items = items.filter((a) => a.authorSlug === options.authorSlug);
  }

  if (options?.search) {
    const q = options.search.trim().toLowerCase();
    items = items.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  items.sort((a, b) =>
    (b.publishedAt || "").localeCompare(a.publishedAt || "")
  );

  if (options?.limit && options.limit > 0) {
    return items.slice(0, options.limit);
  }
  return items;
}

export async function getTickerArticles(limit = 10): Promise<Article[]> {
  const published = await getPublishedArticles();
  const sorted = [...published].sort((a, b) => {
    const scoreA = (a.isBreaking ? 2 : 0) + (a.category === "trending" ? 1 : 0);
    const scoreB = (b.isBreaking ? 2 : 0) + (b.category === "trending" ? 1 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    const viewsDiff = (b.views ?? 0) - (a.views ?? 0);
    if (viewsDiff !== 0) return viewsDiff;
    return (b.publishedAt || "").localeCompare(a.publishedAt || "");
  });
  return sorted.slice(0, limit);
}

export async function incrementArticleViews(slug: string): Promise<void> {
  const d1 = await getD1Database();
  if (d1) {
    await d1
      .prepare(
        "UPDATE articles SET views = COALESCE(views, 0) + 1 WHERE slug = ? AND status = 'published'"
      )
      .bind(slug)
      .run();
    return;
  }
  const store = readLocalStore();
  const idx = store.articles.findIndex(
    (a) => a.slug === slug && a.status === "published"
  );
  if (idx >= 0) {
    store.articles[idx].views = (store.articles[idx].views ?? 0) + 1;
    writeLocalStore(store);
  }
}

export async function getArticleBySlug(
  slug: string,
  includeUnpublished = false
): Promise<Article | null> {
  const d1 = await getD1Database();
  if (d1) {
    const row = await d1
      .prepare("SELECT * FROM articles WHERE slug = ? LIMIT 1")
      .bind(slug)
      .first<Record<string, unknown>>();
    if (!row) return null;
    const article = parseD1Article(row);
    if (!includeUnpublished && article.status !== "published") return null;
    return article;
  }

  const all = await getAllArticles();
  const found = all.find((a) => a.slug === slug) ?? null;
  if (!found) return null;
  if (!includeUnpublished && found.status !== "published") return null;
  return found;
}

export async function getArticleById(id: string): Promise<Article | null> {
  const d1 = await getD1Database();
  if (d1) {
    const row = await d1
      .prepare("SELECT * FROM articles WHERE id = ? LIMIT 1")
      .bind(id)
      .first<Record<string, unknown>>();
    return row ? parseD1Article(row) : null;
  }
  if (isFirebaseRestConfigured()) {
    return firestoreGetDoc<Article>("articles", id);
  }
  return readLocalStore().articles.find((a) => a.id === id) ?? null;
}

export async function getRelatedArticles(
  article: Article,
  limit = 3
): Promise<Article[]> {
  const published = await getPublishedArticles();
  const candidates = published.filter((a) => a.id !== article.id);
  const scored = candidates.map((c) => {
    let score = 0;
    if (c.category === article.category) score += 3;
    const sharedTags = c.tags.filter((t) => article.tags.includes(t)).length;
    score += sharedTags * 2;
    return { article: c, score };
  });
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.article.publishedAt.localeCompare(a.article.publishedAt)
  );
  return scored.slice(0, limit).map((s) => s.article);
}

export async function getRecentArticlesForNewsSitemap(): Promise<Article[]> {
  const published = await getPublishedArticles();
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  return published.filter((a) => new Date(a.publishedAt).getTime() >= cutoff);
}

export async function saveArticle(
  input: Partial<Article> & { id?: string },
  options?: { isAutomated?: boolean }
): Promise<Article> {
  const nowIso = new Date().toISOString();
  const authors = await getAuthors();
  const author =
    authors.find((a) => a.id === input.authorId) ??
    authors.find((a) => a.slug === input.authorSlug) ??
    authors[0];

  const existing = input.id ? await getArticleById(input.id) : null;
  const id = existing?.id ?? input.id ?? `art-${Date.now()}`;

  const content = input.content ?? existing?.content ?? "";
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const readingTimeMinutes = Math.max(1, Math.round(wordCount / 220));

  const nextStatus = input.status ?? existing?.status ?? "draft";
  const publishedAt =
    nextStatus === "published" && existing?.status !== "published"
      ? input.publishedAt || nowIso
      : input.publishedAt ?? existing?.publishedAt ?? nowIso;

  const saved: Article = {
    id,
    title: input.title ?? existing?.title ?? "Untitled Draft",
    subtitle: input.subtitle ?? existing?.subtitle ?? "",
    slug: input.slug ?? existing?.slug ?? `article-${Date.now()}`,
    content,
    excerpt: input.excerpt ?? existing?.excerpt ?? "",
    category: input.category ?? existing?.category ?? "trending",
    tags: input.tags ?? existing?.tags ?? [],
    featuredImage: input.featuredImage ??
      existing?.featuredImage ?? {
        url: "/images/hero-summit.jpg",
        alt: input.title ?? "Global Pulse news image",
        caption: "",
      },
    authorId: author.id,
    authorSlug: author.slug,
    authorName: author.name,
    status: nextStatus,
    isBreaking: input.isBreaking ?? existing?.isBreaking ?? false,
    isFeatured: input.isFeatured ?? existing?.isFeatured ?? false,
    publishedAt,
    updatedAt: nowIso,
    createdAt: existing?.createdAt ?? input.createdAt ?? nowIso,
    scheduledFor: input.scheduledFor ?? existing?.scheduledFor,
    sourceUrls: input.sourceUrls ?? existing?.sourceUrls ?? [],
    sourceHash: input.sourceHash ?? existing?.sourceHash,
    seo: input.seo ??
      existing?.seo ?? {
        metaTitle: input.title ?? "",
        metaDescription: input.excerpt ?? "",
        focusKeyword: "",
      },
    attestations: input.attestations ?? existing?.attestations,
    readingTimeMinutes,
    aiGenerated: input.aiGenerated ?? existing?.aiGenerated ?? false,
  };

  const substantiveChange =
    existing != null &&
    computeMaterialContentHash(existing) !== computeMaterialContentHash(saved);
  if (substantiveChange && !input.attestations) {
    saved.attestations = undefined;
  }

  if (nextStatus === "published") {
    const publishedToday =
      existing?.status === "published" ? 0 : await getPublishedCountToday();
    const gateResult = validatePublicationGate({
      article: saved,
      targetStatus: nextStatus,
      existingArticle: existing,
      isAutomated: options?.isAutomated ?? false,
      publishedToday,
    });
    if (!gateResult.allowed) {
      throw new Error(`Publication blocked: ${gateResult.reasons.join(" ")}`);
    }
  }

  const d1 = await getD1Database();
  if (d1) {
    await d1UpsertArticle(d1, saved);
    return saved;
  }

  if (isFirebaseRestConfigured()) {
    await firestoreSetDoc(
      "articles",
      id,
      saved as unknown as Record<string, unknown>
    );
    return saved;
  }

  const store = readLocalStore();
  const idx = store.articles.findIndex((a) => a.id === id);
  if (idx >= 0) {
    store.articles[idx] = saved;
  } else {
    store.articles.unshift(saved);
  }
  writeLocalStore(store);
  return saved;
}

export async function deleteArticle(id: string): Promise<void> {
  const d1 = await getD1Database();
  if (d1) {
    await d1.prepare("DELETE FROM articles WHERE id = ?").bind(id).run();
    return;
  }
  if (isFirebaseRestConfigured()) {
    await firestoreDeleteDoc("articles", id);
    return;
  }
  const store = readLocalStore();
  store.articles = store.articles.filter((a) => a.id !== id);
  writeLocalStore(store);
}

export async function getFeedSources(): Promise<FeedSource[]> {
  const d1 = await getD1Database();
  if (d1) {
    const { results } = await d1
      .prepare("SELECT * FROM feed_sources")
      .all<Record<string, unknown>>();
    if (results.length === 0) return SEED_FEED_SOURCES;
    return results.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      url: String(r.url),
      category: r.category as CategorySlug,
      enabled: Boolean(r.enabled),
      lastFetchedAt: r.lastFetchedAt ? String(r.lastFetchedAt) : undefined,
    }));
  }
  if (isFirebaseRestConfigured()) {
    const items = await firestoreListCollection<FeedSource>("feed_sources");
    return items.length > 0 ? items : SEED_FEED_SOURCES;
  }
  return readLocalStore().feedSources;
}

export async function saveFeedSource(source: FeedSource): Promise<FeedSource> {
  const id = source.id || `feed-${Date.now()}`;
  const item = { ...source, id };
  const d1 = await getD1Database();
  if (d1) {
    await d1
      .prepare(
        `INSERT INTO feed_sources (id, name, url, category, enabled, lastFetchedAt)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name, url=excluded.url, category=excluded.category,
           enabled=excluded.enabled, lastFetchedAt=excluded.lastFetchedAt`
      )
      .bind(
        item.id,
        item.name,
        item.url,
        item.category,
        item.enabled ? 1 : 0,
        item.lastFetchedAt ?? null
      )
      .run();
    return item;
  }
  if (isFirebaseRestConfigured()) {
    await firestoreSetDoc(
      "feed_sources",
      id,
      item as unknown as Record<string, unknown>
    );
    return item;
  }
  const store = readLocalStore();
  const idx = store.feedSources.findIndex((f) => f.id === id);
  if (idx >= 0) store.feedSources[idx] = item;
  else store.feedSources.push(item);
  writeLocalStore(store);
  return item;
}

export async function deleteFeedSource(id: string): Promise<void> {
  const d1 = await getD1Database();
  if (d1) {
    await d1.prepare("DELETE FROM feed_sources WHERE id = ?").bind(id).run();
    return;
  }
  if (isFirebaseRestConfigured()) {
    await firestoreDeleteDoc("feed_sources", id);
    return;
  }
  const store = readLocalStore();
  store.feedSources = store.feedSources.filter((f) => f.id !== id);
  writeLocalStore(store);
}

export async function getAutomationSettings(): Promise<AutomationSettings> {
  const d1 = await getD1Database();
  if (d1) {
    const row = await d1
      .prepare("SELECT * FROM settings WHERE id = 'default' LIMIT 1")
      .first<Record<string, unknown>>();
    if (!row) return SEED_SETTINGS;
    return {
      id: "default",
      keywords: JSON.parse(String(row.keywords || "[]")),
      excludedKeywords: JSON.parse(String(row.excludedKeywords || "[]")),
      maxArticlesPerRun: Number(row.maxArticlesPerRun || 5),
      defaultAuthorId: String(row.defaultAuthorId || "author-marcus-chen"),
      autoGenerateSeo: Boolean(row.autoGenerateSeo),
      updatedAt: String(row.updatedAt),
    };
  }
  if (isFirebaseRestConfigured()) {
    const doc = await firestoreGetDoc<AutomationSettings>(
      "settings",
      "default"
    );
    return doc ?? SEED_SETTINGS;
  }
  return readLocalStore().settings;
}

export async function saveAutomationSettings(
  settings: Partial<AutomationSettings>
): Promise<AutomationSettings> {
  const current = await getAutomationSettings();
  const next: AutomationSettings = {
    ...current,
    ...settings,
    id: "default",
    updatedAt: new Date().toISOString(),
  };
  const d1 = await getD1Database();
  if (d1) {
    await d1
      .prepare(
        `INSERT INTO settings (id, keywords, excludedKeywords, maxArticlesPerRun, defaultAuthorId, autoGenerateSeo, updatedAt)
         VALUES ('default', ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           keywords=excluded.keywords, excludedKeywords=excluded.excludedKeywords,
           maxArticlesPerRun=excluded.maxArticlesPerRun, defaultAuthorId=excluded.defaultAuthorId,
           autoGenerateSeo=excluded.autoGenerateSeo, updatedAt=excluded.updatedAt`
      )
      .bind(
        JSON.stringify(next.keywords),
        JSON.stringify(next.excludedKeywords),
        next.maxArticlesPerRun,
        next.defaultAuthorId,
        next.autoGenerateSeo ? 1 : 0,
        next.updatedAt
      )
      .run();
    return next;
  }
  if (isFirebaseRestConfigured()) {
    await firestoreSetDoc(
      "settings",
      "default",
      next as unknown as Record<string, unknown>
    );
    return next;
  }
  const store = readLocalStore();
  store.settings = next;
  writeLocalStore(store);
  return next;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const all = await getAllArticles();
  return {
    drafts: all.filter((a) => a.status === "draft").length,
    published: all.filter((a) => a.status === "published").length,
    scheduled: all.filter((a) => a.status === "scheduled").length,
    categories: CATEGORIES.length,
    totalViews: all.reduce((sum, a) => sum + (a.views ?? 0), 0),
  };
}

export async function getPublishedCountToday(): Promise<number> {
  const todayPrefix = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const d1 = await getD1Database();
  if (d1) {
    const row = await d1
      .prepare(
        "SELECT COUNT(*) as cnt FROM articles WHERE status = 'published' AND publishedAt LIKE ?"
      )
      .bind(`${todayPrefix}%`)
      .first<{ cnt: number }>();
    return Number(row?.cnt ?? 0);
  }
  const all = await getPublishedArticles();
  return all.filter((a) => (a.publishedAt || "").startsWith(todayPrefix)).length;
}

function parseD1WebStory(row: Record<string, unknown>): WebStory {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    coverImage: String(row.coverImage),
    category: row.category as CategorySlug,
    authorName: String(row.authorName),
    authorSlug: String(row.authorSlug),
    articleSlug: row.articleSlug ? String(row.articleSlug) : undefined,
    slides: JSON.parse(String(row.slides || "[]")),
    status: (row.status as "published" | "draft") || "published",
    publishedAt: String(row.publishedAt),
    views: Number(row.views || 0),
  };
}

export async function getWebStories(limit = 30): Promise<WebStory[]> {
  const d1 = await getD1Database();
  if (d1) {
    try {
      const { results } = await d1
        .prepare(
          "SELECT * FROM web_stories WHERE status = 'published' ORDER BY publishedAt DESC LIMIT ?"
        )
        .bind(limit)
        .all<Record<string, unknown>>();
      if (results.length > 0) return results.map(parseD1WebStory);
    } catch {
      // Table might not exist yet in older local state
    }
  }
  // Auto-derive initial Web Stories from top published articles if none stored yet
  const top = await getPublishedArticles({ limit: 5 });
  return top.map((a) => ({
    id: `ws-${a.id}`,
    slug: a.slug,
    title: a.title,
    coverImage: a.featuredImage.url,
    category: a.category,
    authorName: a.authorName,
    authorSlug: a.authorSlug,
    articleSlug: a.slug,
    slides: [
      {
        headline: a.title,
        text: a.subtitle || a.excerpt,
        imageUrl: a.featuredImage.url,
        credit: a.featuredImage.credit,
      },
      {
        headline: "Key Takeaway",
        text: a.excerpt,
        imageUrl: a.featuredImage.url,
        credit: a.authorName,
      },
      {
        headline: "Read Full Report",
        text: `Reported by ${a.authorName} on Global Pulse.`,
        imageUrl: a.featuredImage.url,
        credit: "Global Pulse",
      },
    ],
    status: "published",
    publishedAt: a.publishedAt,
    views: a.views ?? 0,
  }));
}

export async function getWebStoryBySlug(slug: string): Promise<WebStory | null> {
  const stories = await getWebStories(50);
  return stories.find((s) => s.slug === slug) ?? null;
}

export async function getAllWebStories(
  status?: "draft" | "published"
): Promise<WebStory[]> {
  const d1 = await getD1Database();
  if (d1) {
    try {
      const { results } = status
        ? await d1
            .prepare("SELECT * FROM web_stories WHERE status = ? ORDER BY publishedAt DESC LIMIT 100")
            .bind(status)
            .all<Record<string, unknown>>()
        : await d1
            .prepare("SELECT * FROM web_stories ORDER BY publishedAt DESC LIMIT 100")
            .all<Record<string, unknown>>();
      const stories = (results ?? []).map(parseD1WebStory);
      // Attach stored attestations from system_meta if present
      const { results: metaRows } = await d1
        .prepare("SELECT key, value FROM system_meta WHERE key LIKE 'ws_attestation:%'")
        .all<{ key: string; value: string }>();
      const attMap = new Map<string, WebStory["attestations"]>();
      for (const m of metaRows ?? []) {
        try {
          const id = m.key.replace(/^ws_attestation:/, "");
          attMap.set(id, JSON.parse(m.value) as WebStory["attestations"]);
        } catch {
          // ignore
        }
      }
      return stories.map((s) => ({
        ...s,
        attestations: attMap.get(s.id) ?? s.attestations,
      }));
    } catch {
      return [];
    }
  }
  const local = readLocalStore().webStories ?? [];
  return status ? local.filter((s) => s.status === status) : local;
}

export async function getWebStoryById(id: string): Promise<WebStory | null> {
  const d1 = await getD1Database();
  if (d1) {
    try {
      const row = await d1
        .prepare("SELECT * FROM web_stories WHERE id = ? LIMIT 1")
        .bind(id)
        .first<Record<string, unknown>>();
      if (!row) return null;
      const story = parseD1WebStory(row);
      const attRow = await d1
        .prepare("SELECT value FROM system_meta WHERE key = ? LIMIT 1")
        .bind(`ws_attestation:${id}`)
        .first<{ value: string }>();
      if (attRow?.value) {
        try {
          story.attestations = JSON.parse(attRow.value) as WebStory["attestations"];
        } catch {
          // ignore
        }
      }
      return story;
    } catch {
      return null;
    }
  }
  return (readLocalStore().webStories ?? []).find((s) => s.id === id) ?? null;
}

export async function getWebStoriesCountToday(): Promise<number> {
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const d1 = await getD1Database();
  if (d1) {
    try {
      const row = await d1
        .prepare(
          "SELECT COUNT(*) as cnt FROM web_stories WHERE status = 'published' AND publishedAt LIKE ?"
        )
        .bind(`${todayPrefix}%`)
        .first<{ cnt: number }>();
      return Number(row?.cnt ?? 0);
    } catch {
      return 0;
    }
  }
  return (readLocalStore().webStories ?? []).filter(
    (s) => s.status === "published" && (s.publishedAt || "").startsWith(todayPrefix)
  ).length;
}

export async function saveWebStory(
  story: WebStory,
  options?: { isAutomated?: boolean }
): Promise<WebStory> {
  const existing = story.id ? await getWebStoryById(story.id) : null;
  const substantiveChange =
    existing != null &&
    computeWebStoryContentHash(existing) !== computeWebStoryContentHash(story);

  const nextStory: WebStory = {
    ...story,
    attestations:
      substantiveChange && !story.attestations ? undefined : story.attestations,
  };

  if (nextStory.status === "published") {
    const webStoriesToday =
      existing?.status === "published" ? 0 : await getWebStoriesCountToday();
    const gate = validateWebStoryPublicationGate({
      story: nextStory,
      targetStatus: "published",
      existingStory: existing,
      isAutomated: options?.isAutomated ?? false,
      webStoriesToday,
    });
    if (!gate.allowed) {
      throw new Error(`Web Story publication blocked: ${gate.reasons.join(" ")}`);
    }
  }

  const d1 = await getD1Database();
  if (d1) {
    await d1
      .prepare(
        `INSERT INTO web_stories (id, slug, title, coverImage, category, authorName, authorSlug, articleSlug, slides, status, publishedAt, views)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title=excluded.title, coverImage=excluded.coverImage, category=excluded.category,
           articleSlug=excluded.articleSlug, slides=excluded.slides, status=excluded.status,
           publishedAt=excluded.publishedAt`
      )
      .bind(
        nextStory.id,
        nextStory.slug,
        nextStory.title,
        nextStory.coverImage,
        nextStory.category,
        nextStory.authorName,
        nextStory.authorSlug,
        nextStory.articleSlug ?? null,
        JSON.stringify(nextStory.slides),
        nextStory.status,
        nextStory.publishedAt,
        nextStory.views ?? 0
      )
      .run();

    if (nextStory.attestations) {
      await d1
        .prepare(
          `INSERT INTO system_meta (key, value, updatedAt)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`
        )
        .bind(
          `ws_attestation:${nextStory.id}`,
          JSON.stringify(nextStory.attestations),
          new Date().toISOString()
        )
        .run();
    } else if (substantiveChange) {
      await d1
        .prepare("DELETE FROM system_meta WHERE key = ?")
        .bind(`ws_attestation:${nextStory.id}`)
        .run();
    }
    return nextStory;
  }

  const store = readLocalStore();
  const list = store.webStories ?? [];
  const idx = list.findIndex((s) => s.id === nextStory.id);
  if (idx >= 0) {
    list[idx] = nextStory;
  } else {
    list.unshift(nextStory);
  }
  store.webStories = list;
  writeLocalStore(store);
  return nextStory;
}
