import { getD1Database } from "@/lib/cloudflare/d1";
import type { CronEnv } from "@/lib/cloudflare/cron";

export interface SeoGrowthReport {
  totalBoostedAllTime: number;
  lastRunCount: number;
  lastRunAt: string;
  lastTriggerReason?: "scheduled" | "views_drop_recovery";
  lastActionSummary?: string;
  recentBoosts: Array<{
    id: string;
    title: string;
    metaTitle: string;
    focusKeyword: string;
    internalLinksCount: number;
    boostedAt: string;
    viewsBefore?: number;
    viewsAfter?: number;
    actionSummary?: string;
    triggerReason?: "scheduled" | "views_drop_recovery";
  }>;
}

async function ensureMetaTable(): Promise<void> {
  const d1 = await getD1Database();
  if (!d1) return;
  try {
    await d1
      .prepare(
        `CREATE TABLE IF NOT EXISTS system_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        )`
      )
      .run();
  } catch {
    // ignore
  }
}

export async function getSeoGrowthReport(): Promise<SeoGrowthReport> {
  const fallback: SeoGrowthReport = {
    totalBoostedAllTime: 0,
    lastRunCount: 0,
    lastRunAt: "",
    recentBoosts: [],
  };
  const d1 = await getD1Database();
  if (!d1) return fallback;
  await ensureMetaTable();
  try {
    const row = await d1
      .prepare("SELECT value FROM system_meta WHERE key = 'seo_growth_report' LIMIT 1")
      .first<{ value: string }>();
    if (!row?.value) return fallback;
    return JSON.parse(row.value) as SeoGrowthReport;
  } catch {
    return fallback;
  }
}

export async function runSeoGrowthAgent(
  env: Pick<CronEnv, "GEMINI_API_KEY" | "OPENAI_API_KEY">,
  maxPerRun = 3,
  triggerReason: "scheduled" | "views_drop_recovery" = "scheduled"
): Promise<SeoGrowthReport> {
  const d1 = await getD1Database();
  if (!d1) return getSeoGrowthReport();
  await ensureMetaTable();

  const prev = await getSeoGrowthReport();
  const prevIds = new Set(prev.recentBoosts.map((b) => b.id));

  const { results: allPublished } = await d1
    .prepare(
      `SELECT id, title, subtitle, slug, excerpt, category, tags, seo, views, publishedAt, updatedAt
       FROM articles
       WHERE status = 'published'
       ORDER BY COALESCE(views, 0) ASC, updatedAt ASC
       LIMIT 40`
    )
    .all<{
      id: string;
      title: string;
      subtitle: string;
      slug: string;
      excerpt: string;
      category: string;
      tags: string;
      seo: string;
      views: number;
      publishedAt: string;
      updatedAt: string;
    }>();

  const list = allPublished ?? [];
  const targets = list
    .filter((a) => !prevIds.has(a.id))
    .slice(0, maxPerRun);

  // If all were boosted recently, pick oldest-updated ones
  const finalTargets = targets.length > 0 ? targets : list.slice(0, maxPerRun);
  const nowIso = new Date().toISOString();
  const newBoosts: SeoGrowthReport["recentBoosts"] = [];

  for (const art of finalTargets) {
    let parsedSeo: {
      metaTitle?: string;
      metaDescription?: string;
      focusKeyword?: string;
      internalLinks?: Array<{ title: string; slug: string }>;
    } = {};
    let parsedTags: string[] = [];
    try {
      parsedSeo = JSON.parse(art.seo || "{}");
      parsedTags = JSON.parse(art.tags || "[]");
    } catch {
      // ignore
    }

    // Build 2-3 fresh internal links from same category
    const relatedLinks = list
      .filter((other) => other.id !== art.id && other.category === art.category)
      .slice(0, 3)
      .map((other) => ({ title: other.title, slug: other.slug }));

    let nextMetaTitle = parsedSeo.metaTitle || art.title;
    let nextMetaDesc = parsedSeo.metaDescription || art.excerpt;
    let nextFocusKw = parsedSeo.focusKeyword || art.category;
    let nextTags = parsedTags;

    const geminiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const prompt = `You are an SEO & Google Discover growth specialist. Optimize the SEO metadata for this news article to maximize Google Search CTR and Google Discover clicks while remaining 100% factual and AdSense-safe.

Article Title: ${art.title}
Subtitle: ${art.subtitle}
Category: ${art.category}
Current Excerpt: ${art.excerpt}

Return strictly valid JSON with keys:
- "metaTitle": 45 to 62 characters, high-CTR journalistic headline
- "metaDescription": 120 to 155 characters with strong search intent
- "focusKeyword": 2 to 4 word high-volume keyword phrase
- "tags": array of 4 relevant SEO tags`;

        const resp = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": geminiKey,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.3,
                responseMimeType: "application/json",
              },
            }),
          }
        );

        if (resp.ok) {
          const data = (await resp.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw.replace(/,\s*([}\]])/g, "$1")) as {
              metaTitle?: string;
              metaDescription?: string;
              focusKeyword?: string;
              tags?: string[];
            };
            if (parsed.metaTitle && parsed.metaTitle.length >= 25 && parsed.metaTitle.length <= 70) {
              nextMetaTitle = parsed.metaTitle.trim();
            }
            if (
              parsed.metaDescription &&
              parsed.metaDescription.length >= 65 &&
              parsed.metaDescription.length <= 168
            ) {
              nextMetaDesc = parsed.metaDescription.trim();
            }
            if (parsed.focusKeyword) {
              nextFocusKw = parsed.focusKeyword.trim();
            }
            if (Array.isArray(parsed.tags) && parsed.tags.length >= 2) {
              nextTags = parsed.tags.slice(0, 4).map((t) => String(t).trim()).filter(Boolean);
            }
          }
        }
      } catch {
        // Keep existing meta if Gemini fails
      }
    }

    const updatedSeo = {
      ...parsedSeo,
      metaTitle: nextMetaTitle,
      metaDescription: nextMetaDesc,
      focusKeyword: nextFocusKw,
      internalLinks: relatedLinks.length > 0 ? relatedLinks : parsedSeo.internalLinks || [],
    };

    const promoteBreaking =
      triggerReason === "views_drop_recovery" && newBoosts.length === 0;

    await d1
      .prepare(
        promoteBreaking
          ? `UPDATE articles
             SET seo = ?, tags = ?, isBreaking = 1, updatedAt = ?
             WHERE id = ?`
          : `UPDATE articles
             SET seo = ?, tags = ?, updatedAt = ?
             WHERE id = ?`
      )
      .bind(JSON.stringify(updatedSeo), JSON.stringify(nextTags), nowIso, art.id)
      .run();

    const changesList = [
      nextMetaTitle !== parsedSeo.metaTitle ? "CTR metaTitle" : "metaTitle verified",
      nextMetaDesc !== parsedSeo.metaDescription ? "metaDescription" : null,
      `${updatedSeo.internalLinks.length} internal links`,
      promoteBreaking ? "promoted to Breaking Ticker" : null,
    ].filter(Boolean);

    const beforeViews = Number(art.views || 0);
    newBoosts.push({
      id: art.id,
      title: art.title,
      metaTitle: nextMetaTitle,
      focusKeyword: nextFocusKw,
      internalLinksCount: updatedSeo.internalLinks.length,
      boostedAt: nowIso,
      viewsBefore: beforeViews,
      viewsAfter: beforeViews,
      actionSummary: changesList.join(" + "),
      triggerReason,
    });
  }

  // Refresh viewsAfter on prior boosts so Before -> After results stay live
  const viewsMap = new Map(list.map((a) => [a.id, Number(a.views || 0)]));
  const refreshedPrev = prev.recentBoosts.map((b) => ({
    ...b,
    viewsBefore: b.viewsBefore ?? 0,
    viewsAfter: viewsMap.has(b.id) ? viewsMap.get(b.id)! : (b.viewsAfter ?? b.viewsBefore ?? 0),
  }));

  const lastActionSummary =
    triggerReason === "views_drop_recovery"
      ? `Views Drop Recovery: boosted ${newBoosts.length} articles (CTR titles, keywords, internal links + Breaking Ticker promotion).`
      : `Scheduled Hourly Boost: upgraded ${newBoosts.length} articles' meta tags, keywords & internal links.`;

  const report: SeoGrowthReport = {
    totalBoostedAllTime: prev.totalBoostedAllTime + newBoosts.length,
    lastRunCount: newBoosts.length,
    lastRunAt: nowIso,
    lastTriggerReason: triggerReason,
    lastActionSummary,
    recentBoosts: [...newBoosts, ...refreshedPrev].slice(0, 15),
  };

  await d1
    .prepare(
      `INSERT INTO system_meta (key, value, updatedAt)
       VALUES ('seo_growth_report', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`
    )
    .bind(JSON.stringify(report), nowIso)
    .run();

  return report;
}
