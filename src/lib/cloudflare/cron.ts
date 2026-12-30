import { evaluateSeoPassGate, getDailyPublishSchedule } from "@/lib/seo-gate";
import { getStoredGscSnapshot, syncGscSitemaps } from "@/lib/gsc";
import { runIndexingAgent } from "@/lib/indexing-agent";
import { runSeoGrowthAgent } from "@/lib/seo-growth-agent";
import { runSupervisorAgent } from "@/lib/supervisor-agent";
import { updatePipelineStatus } from "@/lib/pipeline-status";
import { slugify } from "@/lib/seo";
import type { D1Database } from "@/lib/cloudflare/d1";
import type {
  Article,
  AutomationSettings,
  CategorySlug,
  FeedSource,
  WebStory,
} from "@/types/news";

export interface CronEnv {
  DB?: D1Database;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  GSC_SERVICE_ACCOUNT_JSON?: string;
}

const NICHE_AUTHORS: Record<
  CategorySlug,
  Array<{ id: string; slug: string; name: string; fallbackImg: string }>
> = {
  politics: [
    { id: "author-elena-vance", slug: "elena-vance", name: "Elena Vance", fallbackImg: "/images/hero-summit.jpg" },
    { id: "author-arjun-mehta", slug: "arjun-mehta", name: "Arjun Mehta", fallbackImg: "/images/hero-summit.jpg" },
  ],
  world: [
    { id: "author-arjun-mehta", slug: "arjun-mehta", name: "Arjun Mehta", fallbackImg: "/images/hero-summit.jpg" },
    { id: "author-elena-vance", slug: "elena-vance", name: "Elena Vance", fallbackImg: "/images/hero-summit.jpg" },
  ],
  tech: [
    { id: "author-marcus-chen", slug: "marcus-chen", name: "Marcus Chen", fallbackImg: "/images/tech-chips.jpg" },
    { id: "author-ananya-rao", slug: "ananya-rao", name: "Ananya Rao", fallbackImg: "/images/tech-chips.jpg" },
  ],
  business: [
    { id: "author-priya-nair", slug: "priya-nair", name: "Priya Nair", fallbackImg: "/images/markets-finance.jpg" },
    { id: "author-vikram-kulkarni", slug: "vikram-kulkarni", name: "Vikram Kulkarni", fallbackImg: "/images/markets-finance.jpg" },
  ],
  sports: [
    { id: "author-david-okafor", slug: "david-okafor", name: "David Okafor", fallbackImg: "/images/hero-summit.jpg" },
    { id: "author-rohan-verma", slug: "rohan-verma", name: "Rohan Verma", fallbackImg: "/images/hero-summit.jpg" },
  ],
  science: [
    { id: "author-meera-subramanian", slug: "meera-subramanian", name: "Dr. Meera Subramanian", fallbackImg: "/images/tech-chips.jpg" },
  ],
  trending: [
    { id: "author-sofia-alvarez", slug: "sofia-alvarez", name: "Sofia Alvarez", fallbackImg: "/images/hero-summit.jpg" },
  ],
};

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripPublisherSuffix(title: string): string {
  return title.replace(/\s+[-|–—]\s+[^-|–—]{2,50}$/, "").trim() || title.trim();
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 24);
}

interface ParsedRssItem {
  title: string;
  link: string;
  summary: string;
  publisher: string;
  mediaUrl?: string;
  pubDateMs?: number;
}

function parseRssItems(xml: string): ParsedRssItem[] {
  const items: ParsedRssItem[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches.slice(0, 10)) {
    const rawTitle = (block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
    const link = decodeXmlEntities(
      block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] || ""
    );
    const desc = decodeXmlEntities(
      block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i)?.[1] || ""
    );
    const source = decodeXmlEntities(
      block.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i)?.[1] || ""
    );
    const mediaUrl =
      block.match(/<(?:media:content|enclosure)\b[^>]*\burl=["']([^"']+)["']/i)?.[1];
    const pubDateRaw = (block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] || "").trim();
    const parsedTime = pubDateRaw ? Date.parse(pubDateRaw) : NaN;

    const title = stripPublisherSuffix(decodeXmlEntities(rawTitle));
    if (!title || !link) continue;
    items.push({
      title,
      link,
      summary: desc,
      publisher: source || "News Wire",
      mediaUrl,
      pubDateMs: Number.isFinite(parsedTime) ? parsedTime : undefined,
    });
  }
  return items;
}

const BLOCKED_IMAGE_DOMAINS = [
  "ytimg.com",
  "youtube.com",
  "youtu.be",
  "cnn.",
  "bbc.",
  "bbci.",
  "foxnews.",
  "msnbc.",
  "nbcnews.",
  "cbsnews",
  "abcnews",
  "cnbc.",
  "ndtv.",
  "indiatoday.",
  "republicworld.",
  "timesnow",
  "wion",
  "aljazeera",
  "skynews",
  "shutterstock",
  "gettyimages",
  "alamy.",
  "istockphoto",
  "123rf.",
  "dreamstime",
  "depositphotos",
  "logo",
  "favicon",
  "default-avatar",
  "watermark",
];

async function resolveGoogleSearchImage(
  headline: string,
  fallbackUrl: string,
  env: CronEnv,
  usedUrls?: Set<string>
): Promise<{ url: string; alt: string; caption: string; credit: string }> {
  if (env.GEMINI_API_KEY) {
    try {
      const resp = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Find official, government, public-domain, or clean unbranded web pages (avoid YouTube and TV news channels) with photographs for: ${headline}`,
                  },
                ],
              },
            ],
            tools: [{ google_search: {} }],
          }),
        }
      );

      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{
            groundingMetadata?: {
              groundingChunks?: Array<{
                web?: { uri?: string; title?: string };
              }>;
            };
          }>;
        };
        const chunks =
          data.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        for (const ch of chunks.slice(0, 8)) {
          const pageUri = ch.web?.uri;
          const sourceTitle = ch.web?.title || "Public Source";
          if (!pageUri) continue;
          const lowerTitle = sourceTitle.toLowerCase();
          if (BLOCKED_IMAGE_DOMAINS.some((b) => lowerTitle.includes(b))) continue;
          try {
            const pageResp = await fetch(pageUri, {
              redirect: "follow",
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
              },
            });
            if (!pageResp.ok) continue;
            const html = await pageResp.text();
            const og =
              html.match(
                /<meta[^>]+(?:property=["']og:image["']|name=["']twitter:image["'])[^>]+content=["']([^"']+)["']/i
              )?.[1] ||
              html.match(
                /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property=["']og:image["']|name=["']twitter:image["'])/i
              )?.[1];
            if (!og || !og.startsWith("http")) continue;
            const lower = og.toLowerCase();
            if (
              lower.endsWith(".svg") ||
              BLOCKED_IMAGE_DOMAINS.some((b) => lower.includes(b))
            ) {
              continue;
            }
            if (usedUrls?.has(og)) continue;
            usedUrls?.add(og);
            return {
              url: og,
              alt: headline,
              caption: headline,
              credit: "Global Pulse Editorial",
            };
          } catch {
            // Try next grounded URL
          }
        }
      }
    } catch {
      // Fall back below
    }
  }

  return {
    url: fallbackUrl,
    alt: headline,
    caption: `Editorial illustration for: ${headline}`,
    credit: "Global Pulse Editorial",
  };
}

async function rewriteWithAi(
  item: ParsedRssItem,
  env: CronEnv,
  retryContext?: {
    previousTitle?: string;
    previousContent?: string;
    gateFailures: string[];
  }
): Promise<{
  title?: string;
  subtitle?: string;
  excerpt?: string;
  content?: string;
  imageSearchQuery?: string;
} | null> {
  const retryBlock = retryContext?.gateFailures?.length
    ? `\n\nCRITICAL RETRY INSTRUCTION — Your previous draft FAILED the 13-Point SEO & AdSense Gate for these exact reasons:\n${retryContext.gateFailures
        .map((r) => `- ${r}`)
        .join("\n")}\nFix EVERY single issue above in this rewrite. Ensure content is 650–850 words (minimum 600 words) with 3–4 ## subheadings, excerpt is 70–155 characters, subtitle is 40–150 characters, and headline is 40–100 characters with NO publisher suffix.\nPrevious Headline: ${retryContext.previousTitle || ""}`
    : "";

  const prompt = `You are a senior journalist at Global Pulse Daily. Rewrite the following news dispatch into an original, in-depth, value-added news article that strictly complies with Google News E-E-A-T, SEO, and Google AdSense policies.

Mandatory Rules:
- Write 650 to 850 words (strictly at least 620 words) of original, neutral journalistic prose with context, background, and key takeaways (NO copy-pasting from the source).
- Include 3 to 4 clear ## subheadings and short, readable paragraphs.
- Headline must be 40-100 characters with NO external publisher suffix (do not add "- CNN", "- BBC", etc.).
- Subtitle must be 40-150 characters; Excerpt must be 70-155 characters.
- AdSense Safe: avoid sensationalism, graphic violence, hate, or unverified rumors.
- "imageSearchQuery": 2 to 4 concrete visual keywords to find an exact news photograph (e.g. "Sierra Nevada winter snowstorm", "United Nations Security Council chamber", "semiconductor silicon wafer").
- Return JSON with keys: "title", "subtitle", "excerpt", "content" (Markdown), "imageSearchQuery".${retryBlock}

Source Title: ${item.title}
Source Publisher: ${item.publisher}
Source Summary: ${item.summary}
Source URL: ${item.link}`;

  try {
    if (env.GEMINI_API_KEY) {
      const key = env.GEMINI_API_KEY;
      let resp = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, responseMimeType: "application/json" },
          }),
        }
      );

      if ((resp.status === 401 || resp.status === 403) && key.startsWith("AQ.")) {
        resp = await fetch(
          `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-3.5-flash-lite:generateContent?key=${key}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.3, responseMimeType: "application/json" },
            }),
          }
        );
      }

      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) return JSON.parse(raw);
      }
    } else if (env.OPENAI_API_KEY) {
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "You are a senior wire editor. Return valid JSON only." },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = data.choices?.[0]?.message?.content;
        if (raw) return JSON.parse(raw);
      }
    }
  } catch {
    // Fallback below
  }
  return null;
}

export async function runHourlyAutomation(env: CronEnv): Promise<{
  fetched: number;
  published: number;
  drafts: number;
  webStories: number;
}> {
  const db = env.DB;
  if (!db) return { fetched: 0, published: 0, drafts: 0, webStories: 0 };

  const todayPrefix = new Date().toISOString().slice(0, 10);

  const [feedsRes, settingsRow, hashesRes, pubTodayRow, wsTodayRow, pubListRes, lastPubRow] =
    await Promise.all([
      db.prepare("SELECT * FROM feed_sources WHERE enabled = 1").all<Record<string, unknown>>(),
      db.prepare("SELECT * FROM settings WHERE id = 'default' LIMIT 1").first<Record<string, unknown>>(),
      db.prepare("SELECT sourceHash FROM articles WHERE sourceHash IS NOT NULL").all<{ sourceHash: string }>(),
      db.prepare("SELECT COUNT(*) as cnt FROM articles WHERE status = 'published' AND publishedAt LIKE ?").bind(`${todayPrefix}%`).first<{ cnt: number }>(),
      db.prepare("SELECT COUNT(*) as cnt FROM web_stories WHERE status = 'published' AND publishedAt LIKE ?").bind(`${todayPrefix}%`).first<{ cnt: number }>(),
      db.prepare("SELECT title, slug, category FROM articles WHERE status = 'published' ORDER BY publishedAt DESC LIMIT 30").all<{ title: string; slug: string; category: string }>(),
      db.prepare("SELECT publishedAt FROM articles WHERE status = 'published' ORDER BY publishedAt DESC LIMIT 1").first<{ publishedAt: string }>(),
    ]);

  const feeds: FeedSource[] = feedsRes.results.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    url: String(r.url),
    category: r.category as CategorySlug,
    enabled: true,
  }));

  const settings: AutomationSettings = settingsRow
    ? {
        id: "default",
        keywords: JSON.parse(String(settingsRow.keywords || "[]")),
        excludedKeywords: JSON.parse(String(settingsRow.excludedKeywords || "[]")),
        maxArticlesPerRun: Number(settingsRow.maxArticlesPerRun || 5),
        defaultAuthorId: String(settingsRow.defaultAuthorId || "author-marcus-chen"),
        autoGenerateSeo: Boolean(settingsRow.autoGenerateSeo),
        updatedAt: String(settingsRow.updatedAt || ""),
      }
    : {
        id: "default",
        keywords: [],
        excludedKeywords: ["sponsored", "casino", "betting", "celebrity gossip"],
        maxArticlesPerRun: 5,
        defaultAuthorId: "author-marcus-chen",
        autoGenerateSeo: true,
        updatedAt: new Date().toISOString(),
      };

  const existingHashes = new Set(hashesRes.results.map((r) => r.sourceHash));
  let publishedToday = Number(pubTodayRow?.cnt ?? 0);
  let webStoriesToday = Number(wsTodayRow?.cnt ?? 0);
  const schedule = getDailyPublishSchedule(settings.rampStartDate);
  const blocked = settings.excludedKeywords.map((k) => k.toLowerCase());

  // 24-hour even pacing: 10/day -> 144m (~2.4h), 20/day -> 72m (~1.2h), 30/day -> 48m
  const intervalMinutes = Math.max(
    30,
    Math.floor((24 * 60) / Math.max(1, schedule.dailyArticleLimit))
  );
  const lastPubMs = lastPubRow?.publishedAt ? new Date(lastPubRow.publishedAt).getTime() : 0;
  const minutesSinceLast = lastPubMs > 0 ? (Date.now() - lastPubMs) / 60000 : 9999;
  const isPublishSlotOpen =
    publishedToday < schedule.dailyArticleLimit &&
    minutesSinceLast >= intervalMinutes - 5;

  let fetched = 0;
  let publishedCount = 0;
  let draftCount = 0;
  let wsCount = 0;

  const candidates: Array<{ item: ParsedRssItem; category: CategorySlug; hash: string; score: number }> = [];

  if (isPublishSlotOpen) {
    await updatePipelineStatus(db, {
      state: "running",
      stage: 1,
      nodeId: "agent-fetcher",
      label: `Stage 1: Analyzing ${feeds.length} feeds for this hour's #1 trending story...`,
      updatedAt: new Date().toISOString(),
    });

    const TRENDING_SIGNALS = [
      "breaking", "launches", "announces", "surge", "sec", "fed", "rate",
      "ai", "india", "market", "apple", "google", "nvidia", "openai",
      "trump", "climate", "cyber", "war", "ban", "deal", "billion", "election",
    ];
    const CATEGORY_BOOST: Record<string, number> = {
      ai: 14,
      tech: 12,
      finance: 12,
      business: 11,
      india: 10,
      trending: 10,
      world: 8,
    };

    const feedResults = await Promise.allSettled(
      feeds.map(async (feed) => {
        const resp = await fetch(feed.url, {
          headers: { "User-Agent": "GlobalPulseBot/1.0" },
        });
        if (!resp.ok) return [];
        const xml = await resp.text();
        return parseRssItems(xml).map((item) => ({ item, category: feed.category }));
      })
    );

    const allScored: typeof candidates = [];
    const nowMs = Date.now();

    for (const res of feedResults) {
      if (res.status !== "fulfilled") continue;
      for (const { item, category } of res.value) {
        const blob = `${item.title} ${item.summary}`.toLowerCase();
        if (blocked.some((b) => blob.includes(b))) continue;
        const normUrl = item.link.toLowerCase().split("?")[0];
        const hash = await sha256Hex(`${normUrl}::${item.title.toLowerCase()}`);
        if (existingHashes.has(hash)) continue;
        existingHashes.add(hash);

        const ageHours = item.pubDateMs ? Math.max(0, (nowMs - item.pubDateMs) / 3600000) : 6;
        let score = 0;
        if (ageHours <= 2) score += 50;
        else if (ageHours <= 6) score += 30;
        else if (ageHours <= 12) score += 10;
        else if (ageHours > 24) score -= 20;

        for (const sig of TRENDING_SIGNALS) {
          if (blob.includes(sig)) score += 8;
        }
        score += CATEGORY_BOOST[category] ?? 5;

        allScored.push({ item, category, hash, score });
      }
    }

    allScored.sort((a, b) => b.score - a.score);
    // Pick top 3 trending candidates so if #1 fails SEO gate, #2 can publish in this slot
    candidates.push(...allScored.slice(0, 3));
  }

  fetched = candidates.length;

  if (candidates.length > 0) {
    await updatePipelineStatus(db, {
      state: "running",
      stage: 2,
      nodeId: "agent-rewriter",
      label: `Stage 2: Rewriting #1 trending story (${candidates[0].item.title.slice(0, 48)}...)`,
      updatedAt: new Date().toISOString(),
    });
  }

  const usedRunImages = new Set<string>();
  for (const { item, category, hash } of candidates) {
    if (publishedCount >= 1) break;
    const pool = NICHE_AUTHORS[category] || NICHE_AUTHORS.trending;
    const authorIdx = parseInt(hash.slice(0, 4), 16) % pool.length;
    const author = pool[authorIdx];

    const ai = await rewriteWithAi(item, env);
    const title = stripPublisherSuffix(ai?.title || item.title);
    const subtitle =
      ai?.subtitle ||
      (item.summary ? item.summary.slice(0, 160) : `Developing report from ${item.publisher}.`);
    const excerpt = ai?.excerpt || subtitle;
    const content =
      ai?.content ||
      `${subtitle}\n\n## Key Developments\n\nAccording to reporting from ${item.publisher}, officials and analysts are monitoring this development closely.\n\n## Context & Outlook\n\nEditors should verify primary institutional statements before publishing.`;

    const featuredImage = item.mediaUrl
      ? { url: item.mediaUrl, alt: title, caption: `Photo via ${item.publisher}`, credit: item.publisher }
      : await resolveGoogleSearchImage(title, author.fallbackImg, env, usedRunImages);

    const slug = slugify(title);
    const tags = [category.charAt(0).toUpperCase() + category.slice(1)];
    for (const w of title.split(/\s+/)) {
      const cleanW = w.replace(/[^a-zA-Z0-9]/g, "");
      if (cleanW.length >= 4 && !tags.includes(cleanW)) tags.push(cleanW);
      if (tags.length >= 4) break;
    }

    const internalLinks = pubListRes.results
      .filter((p) => p.category === category && p.slug !== slug)
      .slice(0, 2)
      .map((p) => ({ title: p.title, slug: p.slug }));

    const nowIso = new Date().toISOString();
    const article: Article = {
      id: `art-${hash.slice(0, 12)}`,
      title,
      subtitle,
      slug,
      content,
      excerpt,
      category,
      tags,
      featuredImage,
      authorId: author.id,
      authorSlug: author.slug,
      authorName: author.name,
      status: "draft",
      isBreaking: false,
      isFeatured: false,
      publishedAt: nowIso,
      updatedAt: nowIso,
      createdAt: nowIso,
      sourceUrls: [{ title: item.title, url: item.link, publisher: item.publisher }],
      sourceHash: hash,
      seo: {
        metaTitle: title.length > 60 ? `${title.slice(0, 57).trim()}...` : title,
        metaDescription: excerpt.length > 160 ? `${excerpt.slice(0, 157).trim()}...` : excerpt,
        focusKeyword: tags.slice(1, 3).join(" ").toLowerCase() || category,
        internalLinks,
      },
      readingTimeMinutes: Math.max(1, Math.round(content.split(/\s+/).length / 220)),
      aiGenerated: true,
      views: 0,
    };

    let gate = evaluateSeoPassGate(article);
    if (!gate.passed && (env.GEMINI_API_KEY || env.OPENAI_API_KEY)) {
      for (let attempt = 0; attempt < 2 && !gate.passed; attempt++) {
        const retryAi = await rewriteWithAi(item, env, {
          previousTitle: article.title,
          previousContent: article.content,
          gateFailures: gate.reasons,
        });
        if (!retryAi) break;

        if (retryAi.title) {
          article.title = stripPublisherSuffix(retryAi.title);
          article.seo.metaTitle =
            article.title.length > 60
              ? `${article.title.slice(0, 57).trim()}...`
              : article.title;
        }
        if (retryAi.subtitle) {
          article.subtitle = retryAi.subtitle;
        }
        if (retryAi.excerpt) {
          article.excerpt = retryAi.excerpt;
          article.seo.metaDescription =
            article.excerpt.length > 160
              ? `${article.excerpt.slice(0, 157).trim()}...`
              : article.excerpt;
        }
        if (retryAi.content) {
          article.content = retryAi.content;
          article.readingTimeMinutes = Math.max(
            1,
            Math.round(article.content.split(/\s+/).length / 220)
          );
        }
        gate = evaluateSeoPassGate(article);
      }
    }

    const canPublish = gate.passed && publishedToday < schedule.dailyArticleLimit;
    article.status = canPublish ? "published" : "draft";
    if (canPublish) {
      publishedToday++;
      publishedCount++;
    } else {
      draftCount++;
    }

    await db
      .prepare(
        `INSERT INTO articles (
          id, title, subtitle, slug, content, excerpt, category, tags,
          featuredImage, authorId, authorSlug, authorName, status,
          isBreaking, isFeatured, publishedAt, updatedAt, createdAt,
          scheduledFor, sourceUrls, sourceHash, seo, readingTimeMinutes, aiGenerated, views
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, NULL, ?, ?, ?, ?, 1, 0)
        ON CONFLICT(id) DO NOTHING`
      )
      .bind(
        article.id,
        article.title,
        article.subtitle,
        article.slug,
        article.content,
        article.excerpt,
        article.category,
        JSON.stringify(article.tags),
        JSON.stringify(article.featuredImage),
        article.authorId,
        article.authorSlug,
        article.authorName,
        article.status,
        article.publishedAt,
        article.updatedAt,
        article.createdAt,
        JSON.stringify(article.sourceUrls),
        article.sourceHash,
        JSON.stringify(article.seo),
        article.readingTimeMinutes
      )
      .run();

    // Agent 4: Auto-create up to 5 Web Stories/day
    if (webStoriesToday < schedule.dailyWebStoryLimit) {
      const ws: WebStory = {
        id: `ws-${article.id}`,
        slug: article.slug,
        title: article.title,
        coverImage: article.featuredImage.url,
        category: article.category,
        authorName: article.authorName,
        authorSlug: article.authorSlug,
        articleSlug: article.status === "published" ? article.slug : undefined,
        slides: [
          {
            headline: article.title,
            text: article.subtitle.slice(0, 180),
            imageUrl: article.featuredImage.url,
            credit: article.featuredImage.credit,
          },
          {
            headline: "Key Takeaway",
            text: article.excerpt.slice(0, 180),
            imageUrl: article.featuredImage.url,
            credit: article.authorName,
          },
          {
            headline: "Read Full Report",
            text: `By ${article.authorName} · Tap below for full coverage.`,
            imageUrl: article.featuredImage.url,
            credit: "Global Pulse Daily",
          },
        ],
        status: "published",
        publishedAt: nowIso,
        views: 0,
      };

      await db
        .prepare(
          `INSERT INTO web_stories (id, slug, title, coverImage, category, authorName, authorSlug, articleSlug, slides, status, publishedAt, views)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, 0)
           ON CONFLICT(id) DO NOTHING`
        )
        .bind(
          ws.id,
          ws.slug,
          ws.title,
          ws.coverImage,
          ws.category,
          ws.authorName,
          ws.authorSlug,
          ws.articleSlug ?? null,
          JSON.stringify(ws.slides),
          ws.publishedAt
        )
        .run();

      webStoriesToday++;
      wsCount++;
    }
  }

  // Self-Healing Loop: Pick up to 2 pending drafts that failed the 13-point gate and route back to Agent 2
  if (env.GEMINI_API_KEY || env.OPENAI_API_KEY) {
    const draftRows = await db
      .prepare(
        `SELECT id, title, subtitle, slug, content, excerpt, category, tags,
                featuredImage, sourceUrls, seo
         FROM articles
         WHERE status = 'draft'
         ORDER BY updatedAt ASC
         LIMIT 2`
      )
      .all<{
        id: string;
        title: string;
        subtitle: string;
        slug: string;
        content: string;
        excerpt: string;
        category: string;
        tags: string;
        featuredImage: string;
        sourceUrls: string;
        seo: string;
      }>();

    for (const row of draftRows.results ?? []) {
      let parsedTags: string[] = [];
      let parsedSources: Array<{ title: string; url: string; publisher: string }> = [];
      let parsedImg: { url: string; alt: string; caption: string; credit: string } = {
        url: "",
        alt: "",
        caption: "",
        credit: "",
      };
      let parsedSeo: {
        metaTitle: string;
        metaDescription: string;
        focusKeyword: string;
        internalLinks: Array<{ title: string; slug: string }>;
      } = {
        metaTitle: row.title,
        metaDescription: row.excerpt,
        focusKeyword: row.category,
        internalLinks: [],
      };
      try {
        parsedTags = JSON.parse(row.tags || "[]");
        parsedSources = JSON.parse(row.sourceUrls || "[]");
        parsedImg = JSON.parse(row.featuredImage || "{}");
        parsedSeo = JSON.parse(row.seo || "{}");
      } catch {
        // ignore JSON parse issues
      }

      const draftObj: Partial<Article> = {
        id: row.id,
        title: row.title,
        subtitle: row.subtitle,
        slug: row.slug,
        content: row.content,
        excerpt: row.excerpt,
        category: row.category as Article["category"],
        tags: parsedTags,
        featuredImage: parsedImg,
        sourceUrls: parsedSources,
        seo: parsedSeo,
      };

      let gate = evaluateSeoPassGate(draftObj);
      if (gate.passed && publishedToday < schedule.dailyArticleLimit) {
        const nowIso = new Date().toISOString();
        await db
          .prepare(
            "UPDATE articles SET status = 'published', publishedAt = ?, updatedAt = ? WHERE id = ?"
          )
          .bind(nowIso, nowIso, row.id)
          .run();
        publishedToday++;
        publishedCount++;
        continue;
      }

      if (!gate.passed) {
        const source = parsedSources[0] || {
          title: row.title,
          url: "https://globalpulsedaily.co.in",
          publisher: "Global Pulse Wire",
        };
        const retryAi = await rewriteWithAi(
          {
            title: row.title,
            link: source.url,
            summary: row.excerpt || row.subtitle,
            publisher: source.publisher,
          },
          env,
          {
            previousTitle: row.title,
            previousContent: row.content,
            gateFailures: gate.reasons,
          }
        );

        if (retryAi) {
          const newTitle = stripPublisherSuffix(retryAi.title || row.title);
          const newSubtitle = retryAi.subtitle || row.subtitle;
          const newExcerpt = retryAi.excerpt || row.excerpt || newSubtitle;
          const newContent = retryAi.content || row.content;
          const newMetaTitle =
            newTitle.length > 60 ? `${newTitle.slice(0, 57).trim()}...` : newTitle;
          const newMetaDesc =
            newExcerpt.length > 160
              ? `${newExcerpt.slice(0, 157).trim()}...`
              : newExcerpt;
          const newSeo = {
            ...parsedSeo,
            metaTitle: newMetaTitle,
            metaDescription: newMetaDesc,
          };
          const newReadingTime = Math.max(
            1,
            Math.round(newContent.split(/\s+/).length / 220)
          );

          draftObj.title = newTitle;
          draftObj.subtitle = newSubtitle;
          draftObj.excerpt = newExcerpt;
          draftObj.content = newContent;
          draftObj.seo = newSeo;

          gate = evaluateSeoPassGate(draftObj);
          const nowIso = new Date().toISOString();
          const nextStatus =
            gate.passed && publishedToday < schedule.dailyArticleLimit
              ? "published"
              : "draft";

          await db
            .prepare(
              `UPDATE articles
               SET title = ?, subtitle = ?, excerpt = ?, content = ?,
                   seo = ?, readingTimeMinutes = ?, status = ?, updatedAt = ?,
                   publishedAt = CASE WHEN ? = 'published' THEN ? ELSE publishedAt END
               WHERE id = ?`
            )
            .bind(
              newTitle,
              newSubtitle,
              newExcerpt,
              newContent,
              JSON.stringify(newSeo),
              newReadingTime,
              nextStatus,
              nowIso,
              nextStatus,
              nowIso,
              row.id
            )
            .run();

          if (nextStatus === "published") {
            publishedToday++;
            publishedCount++;
          }
        }
      }
    }
  }

  // Automated 24-hour Google Search Console Sitemap Sync
  try {
    const gscSnap = await getStoredGscSnapshot();
    const lastCheckMs = gscSnap?.lastCheckedAt
      ? new Date(gscSnap.lastCheckedAt).getTime()
      : 0;
    const oneDayMs = 24 * 60 * 60 * 1000;
    if (!lastCheckMs || Date.now() - lastCheckMs >= oneDayMs) {
      await updatePipelineStatus(db, {
        state: "running",
        stage: 4,
        nodeId: "seo-distribution",
        label: "Stage 4: Syncing Sitemaps & Google Search Console...",
        updatedAt: new Date().toISOString(),
      });
      await syncGscSitemaps(env.GSC_SERVICE_ACCOUNT_JSON);
    }
  } catch {
    // Non-fatal: keep cron healthy even if GSC API is temporarily unreachable
  }

  // Agent 5: Cross-check Articles & Web Stories indexing and submit unindexed URLs
  try {
    await updatePipelineStatus(db, {
      state: "running",
      stage: 4,
      nodeId: "agent-indexer",
      label: "Stage 4: Agent 5 checking & indexing unindexed articles & Web Stories...",
      updatedAt: new Date().toISOString(),
    });
    await runIndexingAgent(env.GSC_SERVICE_ACCOUNT_JSON, 8);
  } catch {
    // Non-fatal
  }

  // Agent 6: SEO Growth & Views Booster (metaTitle, metaDescription, internal links)
  try {
    await updatePipelineStatus(db, {
      state: "running",
      stage: 4,
      nodeId: "agent-seo-growth",
      label: "Stage 4: Agent 6 optimizing SEO metadata & internal links for views...",
      updatedAt: new Date().toISOString(),
    });
    await runSeoGrowthAgent(env, 3, "scheduled");
  } catch {
    // Non-fatal
  }

  const finishedIso = new Date().toISOString();
  await updatePipelineStatus(db, {
    state: "idle",
    stage: 0,
    nodeId: "cron-trigger",
    label: "Idle — Waiting for next 30m Cron (*/30 * * * *)",
    updatedAt: finishedIso,
    lastRunAt: finishedIso,
    lastSummary: {
      fetched,
      published: publishedCount,
      drafts: draftCount,
      webStories: wsCount,
    },
  });

  // Agent 7: Supervisor & Watchdog Audit + Daily Views/Revenue Drop Recovery + WhatsApp Alert
  try {
    const supReport = await runSupervisorAgent({
      forceWhatsApp: false,
      hasAiKey: Boolean(env.GEMINI_API_KEY || env.OPENAI_API_KEY),
    });
    if (supReport.viewsMonitor?.isDropAlert) {
      await runSeoGrowthAgent(env, 5, "views_drop_recovery");
      await runSupervisorAgent({
        forceWhatsApp: false,
        hasAiKey: Boolean(env.GEMINI_API_KEY || env.OPENAI_API_KEY),
      });
    }
  } catch {
    // Non-fatal
  }

  return { fetched, published: publishedCount, drafts: draftCount, webStories: wsCount };
}
