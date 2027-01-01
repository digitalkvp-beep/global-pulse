import { getD1Database } from "@/lib/cloudflare/d1";
import { getAllArticles, getWebStories } from "@/lib/repository";
import {
  getStoredGscSnapshot,
  syncGscSitemaps,
  type GscSyncSnapshot,
} from "@/lib/gsc";
import {
  getIndexingReport,
  type IndexingAgentReport,
} from "@/lib/indexing-agent";
import {
  getSeoGrowthReport,
  type SeoGrowthReport,
} from "@/lib/seo-growth-agent";
import {
  getStoredSupervisorReport,
  runSupervisorAgent,
  type SupervisorReport,
} from "@/lib/supervisor-agent";

export interface RealtimeEvent {
  slug: string;
  title: string;
  category: string;
  country: string;
  city: string;
  device: string;
  referrer: string;
  viewedAt: string;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  views: number;
  articlesPublished: number;
}

export interface AnalyticsPayload {
  realtime: {
    viewsLast5Min: number;
    viewsLast30Min: number;
    viewsLast60Min: number;
    recentEvents: RealtimeEvent[];
    perMinuteSeries: Array<{ minute: string; views: number }>;
  };
  growth: {
    todayViews: number;
    yesterdayViews: number;
    dailyGrowthPct: number | null;
    last7DaysViews: number;
    prev7DaysViews: number;
    weeklyGrowthPct: number | null;
    last30DaysViews: number;
    prev30DaysViews: number;
    monthlyGrowthPct: number | null;
    dailySeries: TimeSeriesPoint[];
    weeklySeries: TimeSeriesPoint[];
    monthlySeries: TimeSeriesPoint[];
  };
  breakdowns: {
    byCategory: Array<{ category: string; articles: number; views: number; sharePct: number }>;
    byAuthor: Array<{
      rank: number;
      authorName: string;
      authorSlug: string;
      articles: number;
      views: number;
      estimatedRevenueUsd: number;
      monthlyTargetUsd: number;
      targetProgressPct: number;
    }>;
    byCountry: Array<{ country: string; views: number; sharePct: number }>;
    byCity: Array<{ city: string; country: string; views: number; sharePct: number }>;
    byDevice: Array<{ device: string; views: number }>;
    byReferrer: Array<{ source: string; views: number }>;
  };
  topArticles: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    authorName: string;
    views: number;
    publishedAt: string;
  }>;
  summary: {
    totalAllTimeViews: number;
    totalPublishedArticles: number;
    totalDrafts: number;
    totalWebStories: number;
    totalWebStoryViews: number;
    avgViewsPerArticle: number;
    ga4PropertyId: string;
    gtmId: string;
    adsenseClientId: string;
    generatedAt: string;
  };
  gscSitemaps: GscSyncSnapshot | null;
  indexingReport: IndexingAgentReport;
  seoGrowthReport: SeoGrowthReport;
  supervisorReport: SupervisorReport;
  publishedByDay: Array<{
    date: string;
    label: string;
    count: number;
    articles: Array<{
      id: string;
      slug: string;
      title: string;
      category: string;
      authorName: string;
      views: number;
      publishedAt: string;
    }>;
  }>;
}

let ensuredViewEventsTable = false;

async function ensureViewEventsTable(): Promise<void> {
  if (ensuredViewEventsTable) return;
  const d1 = await getD1Database();
  if (!d1) return;
  try {
    await d1
      .prepare(
        `CREATE TABLE IF NOT EXISTS view_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT NOT NULL,
          title TEXT,
          category TEXT,
          country TEXT,
          city TEXT,
          device TEXT,
          referrer TEXT,
          viewedAt TEXT NOT NULL
        )`
      )
      .run();
    try {
      await d1.prepare("ALTER TABLE view_events ADD COLUMN city TEXT").run();
    } catch {
      // Column already exists
    }
    await d1
      .prepare("CREATE INDEX IF NOT EXISTS idx_view_events_viewedAt ON view_events(viewedAt DESC)")
      .run();
    ensuredViewEventsTable = true;
  } catch {
    // Ignore if table already exists or D1 is temporarily unavailable
  }
}

export function classifyReferrer(rawReferrer: string): string {
  const ref = rawReferrer.trim().toLowerCase();
  if (!ref) return "Direct";
  if (ref.includes("globalpulsedaily.co.in") || ref.includes("workers.dev") || ref.includes("localhost")) {
    return "Internal";
  }
  if (ref.includes("news.google.") || ref.includes("discover")) {
    return "Google News / Discover";
  }
  if (ref.includes("google.")) {
    return "Google Search";
  }
  if (ref.includes("bing.") || ref.includes("duckduckgo.") || ref.includes("yahoo.")) {
    return "Other Search";
  }
  if (
    ref.includes("whatsapp") ||
    ref.includes("t.co") ||
    ref.includes("twitter.com") ||
    ref.includes("x.com") ||
    ref.includes("facebook.com") ||
    ref.includes("instagram.com") ||
    ref.includes("linkedin.com") ||
    ref.includes("reddit.com") ||
    ref.includes("t.me")
  ) {
    return "Social";
  }
  return "Referral";
}

export function classifyDevice(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  if (!ua) return "Desktop";
  if (/ipad|tablet|playbook|silk/i.test(ua)) return "Tablet";
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "Mobile";
  return "Desktop";
}

export async function recordViewEvent(params: {
  slug: string;
  country?: string;
  city?: string;
  device?: string;
  referrer?: string;
}): Promise<void> {
  const d1 = await getD1Database();
  if (!d1) return;

  await ensureViewEventsTable();
  const nowIso = new Date().toISOString();

  // Look up article title & category so realtime feed is rich
  const article = await d1
    .prepare("SELECT title, category FROM articles WHERE slug = ? AND status = 'published' LIMIT 1")
    .bind(params.slug)
    .first<{ title: string; category: string }>();

  await d1
    .prepare(
      `INSERT INTO view_events (slug, title, category, country, city, device, referrer, viewedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      params.slug,
      article?.title ?? params.slug,
      article?.category ?? "general",
      (params.country || "IN").toUpperCase().slice(0, 8),
      (params.city || "Unknown").trim().slice(0, 64),
      params.device || "Desktop",
      params.referrer || "Direct",
      nowIso
    )
    .run();
}

function calcGrowthPct(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function getIsoWeekKey(date: Date): { key: string; label: string } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const key = `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  const label = `W${weekNo}`;
  return { key, label };
}

export async function getAnalyticsData(): Promise<AnalyticsPayload> {
  await ensureViewEventsTable();
  const [articles, webStories, d1] = await Promise.all([
    getAllArticles(),
    getWebStories(200),
    getD1Database(),
  ]);

  const published = articles.filter((a) => a.status === "published");
  const drafts = articles.filter((a) => a.status === "draft");

  const now = new Date();
  const ms5m = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
  const ms30m = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
  const ms60m = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const ms60d = new Date(now.getTime() - 60 * 86400000).toISOString();
  const ms180d = new Date(now.getTime() - 180 * 86400000).toISOString();

  let events60d: RealtimeEvent[] = [];
  const dailyViewCounts = new Map<string, number>();
  const monthlyViewCounts = new Map<string, number>();

  if (d1) {
    try {
      const { results: recentRows } = await d1
        .prepare(
          `SELECT slug, COALESCE(title, slug) as title, COALESCE(category, 'general') as category,
                  COALESCE(country, 'IN') as country, COALESCE(city, 'Unknown') as city,
                  COALESCE(device, 'Desktop') as device,
                  COALESCE(referrer, 'Direct') as referrer, viewedAt
           FROM view_events
           WHERE viewedAt >= ?
           ORDER BY viewedAt DESC
           LIMIT 5000`
        )
        .bind(ms60d)
        .all<RealtimeEvent>();
      events60d = recentRows ?? [];

      const { results: monthlyRows } = await d1
        .prepare(
          `SELECT substr(viewedAt, 1, 7) as ym, COUNT(*) as cnt
           FROM view_events
           WHERE viewedAt >= ?
           GROUP BY ym`
        )
        .bind(ms180d)
        .all<{ ym: string; cnt: number }>();
      for (const row of monthlyRows ?? []) {
        monthlyViewCounts.set(row.ym, Number(row.cnt || 0));
      }

      for (const ev of events60d) {
        const dayKey = ev.viewedAt.slice(0, 10);
        dailyViewCounts.set(dayKey, (dailyViewCounts.get(dayKey) ?? 0) + 1);
      }
    } catch {
      events60d = [];
    }
  }

  // Realtime metrics
  const viewsLast5Min = events60d.filter((e) => e.viewedAt >= ms5m).length;
  const viewsLast30Min = events60d.filter((e) => e.viewedAt >= ms30m).length;
  const viewsLast60Min = events60d.filter((e) => e.viewedAt >= ms60m).length;

  const perMinuteMap = new Map<string, number>();
  for (let i = 29; i >= 0; i--) {
    const t = new Date(now.getTime() - i * 60000);
    const label = t.toISOString().slice(11, 16); // HH:MM UTC
    perMinuteMap.set(label, 0);
  }
  for (const ev of events60d) {
    if (ev.viewedAt < ms30m) continue;
    const hhmm = ev.viewedAt.slice(11, 16);
    if (perMinuteMap.has(hhmm)) {
      perMinuteMap.set(hhmm, (perMinuteMap.get(hhmm) ?? 0) + 1);
    }
  }
  const perMinuteSeries = Array.from(perMinuteMap.entries()).map(([minute, views]) => ({
    minute,
    views,
  }));

  // Growth metrics (Today vs Yesterday, 7d vs prev 7d, 30d vs prev 30d)
  const todayKey = now.toISOString().slice(0, 10);
  const yesterdayKey = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
  const todayViews = dailyViewCounts.get(todayKey) ?? 0;
  const yesterdayViews = dailyViewCounts.get(yesterdayKey) ?? 0;

  let last7DaysViews = 0;
  let prev7DaysViews = 0;
  let last30DaysViews = 0;
  let prev30DaysViews = 0;

  for (let i = 0; i < 60; i++) {
    const k = new Date(now.getTime() - i * 86400000).toISOString().slice(0, 10);
    const v = dailyViewCounts.get(k) ?? 0;
    if (i < 7) last7DaysViews += v;
    else if (i < 14) prev7DaysViews += v;
    if (i < 30) last30DaysViews += v;
    else prev30DaysViews += v;
  }

  // Articles published per day map
  const articlesByDay = new Map<string, number>();
  const articlesByMonth = new Map<string, number>();
  const articlesByWeek = new Map<string, number>();
  for (const art of published) {
    const d = (art.publishedAt || "").slice(0, 10);
    if (d) {
      articlesByDay.set(d, (articlesByDay.get(d) ?? 0) + 1);
      articlesByMonth.set(d.slice(0, 7), (articlesByMonth.get(d.slice(0, 7)) ?? 0) + 1);
      const dt = new Date(art.publishedAt);
      if (!Number.isNaN(dt.getTime())) {
        const { key } = getIsoWeekKey(dt);
        articlesByWeek.set(key, (articlesByWeek.get(key) ?? 0) + 1);
      }
    }
  }

  // Daily series (last 30 days)
  const dailySeries: TimeSeriesPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(now.getTime() - i * 86400000);
    const key = dt.toISOString().slice(0, 10);
    const label = dt.toLocaleDateString("en-IN", { month: "short", day: "numeric", timeZone: "UTC" });
    dailySeries.push({
      key,
      label,
      views: dailyViewCounts.get(key) ?? 0,
      articlesPublished: articlesByDay.get(key) ?? 0,
    });
  }

  // Weekly series (last 12 weeks)
  const viewsByWeek = new Map<string, number>();
  for (const ev of events60d) {
    const dt = new Date(ev.viewedAt);
    if (!Number.isNaN(dt.getTime())) {
      const { key } = getIsoWeekKey(dt);
      viewsByWeek.set(key, (viewsByWeek.get(key) ?? 0) + 1);
    }
  }
  const weeklySeries: TimeSeriesPoint[] = [];
  const seenWeeks = new Set<string>();
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(now.getTime() - i * 7 * 86400000);
    const { key, label } = getIsoWeekKey(dt);
    if (seenWeeks.has(key)) continue;
    seenWeeks.add(key);
    weeklySeries.push({
      key,
      label,
      views: viewsByWeek.get(key) ?? 0,
      articlesPublished: articlesByWeek.get(key) ?? 0,
    });
  }

  // Monthly series (last 6 months)
  const monthlySeries: TimeSeriesPoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = dt.toISOString().slice(0, 7);
    const label = dt.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
    monthlySeries.push({
      key,
      label,
      views: monthlyViewCounts.get(key) ?? 0,
      articlesPublished: articlesByMonth.get(key) ?? 0,
    });
  }

  // Category & Author breakdowns (all-time from articles)
  const totalAllTimeViews = published.reduce((acc, a) => acc + (a.views ?? 0), 0);
  const catMap = new Map<string, { articles: number; views: number }>();
  const authorMap = new Map<string, { authorName: string; authorSlug: string; articles: number; views: number }>();

  for (const a of published) {
    const c = a.category || "world";
    const curCat = catMap.get(c) ?? { articles: 0, views: 0 };
    curCat.articles += 1;
    curCat.views += a.views ?? 0;
    catMap.set(c, curCat);

    const authKey = a.authorSlug || a.authorName;
    const curAuth = authorMap.get(authKey) ?? {
      authorName: a.authorName,
      authorSlug: a.authorSlug,
      articles: 0,
      views: 0,
    };
    curAuth.articles += 1;
    curAuth.views += a.views ?? 0;
    authorMap.set(authKey, curAuth);
  }

  const byCategory = Array.from(catMap.entries())
    .map(([category, val]) => ({
      category,
      articles: val.articles,
      views: val.views,
      sharePct: totalAllTimeViews > 0 ? Math.round((val.views / totalAllTimeViews) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.views - a.views);

  const AUTHOR_TARGET_USD = 20;
  const byAuthor = Array.from(authorMap.values())
    .sort((a, b) => b.views - a.views)
    .map((auth, idx) => {
      const estimatedRevenueUsd = Math.round(((auth.views / 1000) * 4.5) * 100) / 100;
      return {
        ...auth,
        rank: idx + 1,
        estimatedRevenueUsd,
        monthlyTargetUsd: AUTHOR_TARGET_USD,
        targetProgressPct: Math.min(
          100,
          Math.round((estimatedRevenueUsd / AUTHOR_TARGET_USD) * 100)
        ),
      };
    });

  // Country, City, Device, Referrer breakdowns (from view_events last 60d)
  const totalGeoViews = Math.max(1, events60d.length);
  const countryMap = new Map<string, number>();
  const cityMap = new Map<string, { city: string; country: string; views: number }>();
  const deviceMap = new Map<string, number>();
  const referrerMap = new Map<string, number>();
  for (const ev of events60d) {
    const countryCode = ev.country || "IN";
    const cityName = ev.city || "Unknown";
    countryMap.set(countryCode, (countryMap.get(countryCode) ?? 0) + 1);
    const cityKey = `${cityName}::${countryCode}`;
    const existingCity = cityMap.get(cityKey) ?? { city: cityName, country: countryCode, views: 0 };
    existingCity.views += 1;
    cityMap.set(cityKey, existingCity);
    deviceMap.set(ev.device || "Desktop", (deviceMap.get(ev.device || "Desktop") ?? 0) + 1);
    referrerMap.set(ev.referrer || "Direct", (referrerMap.get(ev.referrer || "Direct") ?? 0) + 1);
  }

  const byCountry = Array.from(countryMap.entries())
    .map(([country, views]) => ({
      country,
      views,
      sharePct: Math.round((views / totalGeoViews) * 1000) / 10,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 12);

  const byCity = Array.from(cityMap.values())
    .map((c) => ({
      ...c,
      sharePct: Math.round((c.views / totalGeoViews) * 1000) / 10,
    }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 12);

  const byDevice = Array.from(deviceMap.entries())
    .map(([device, views]) => ({ device, views }))
    .sort((a, b) => b.views - a.views);

  const byReferrer = Array.from(referrerMap.entries())
    .map(([source, views]) => ({ source, views }))
    .sort((a, b) => b.views - a.views);

  const topArticles = [...published]
    .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
    .slice(0, 15)
    .map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      category: a.category,
      authorName: a.authorName,
      views: a.views ?? 0,
      publishedAt: a.publishedAt,
    }));

  const totalWebStoryViews = webStories.reduce((acc, ws) => acc + (ws.views ?? 0), 0);

  let gscSitemaps = await getStoredGscSnapshot();
  if (!gscSitemaps) {
    try {
      gscSitemaps = await syncGscSitemaps();
    } catch {
      gscSitemaps = null;
    }
  }

  const pubDayMap = new Map<
    string,
    {
      date: string;
      label: string;
      articles: Array<{
        id: string;
        slug: string;
        title: string;
        category: string;
        authorName: string;
        views: number;
        publishedAt: string;
      }>;
    }
  >();

  for (const a of [...published].sort((x, y) =>
    (y.publishedAt || "").localeCompare(x.publishedAt || "")
  )) {
    const dt = new Date(a.publishedAt || Date.now());
    const dateKey = Number.isNaN(dt.getTime())
      ? "unknown"
      : dt.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const label = Number.isNaN(dt.getTime())
      ? "Unknown Date"
      : dt.toLocaleDateString("en-IN", {
          timeZone: "Asia/Kolkata",
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
    const entry = pubDayMap.get(dateKey) ?? { date: dateKey, label, articles: [] };
    entry.articles.push({
      id: a.id,
      slug: a.slug,
      title: a.title,
      category: a.category,
      authorName: a.authorName,
      views: a.views ?? 0,
      publishedAt: a.publishedAt,
    });
    pubDayMap.set(dateKey, entry);
  }

  const publishedByDay = Array.from(pubDayMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((d) => ({
      date: d.date,
      label: d.label,
      count: d.articles.length,
      articles: d.articles,
    }));

  const indexingReport = await getIndexingReport();
  const seoGrowthReport = await getSeoGrowthReport();
  const supervisorReport =
    (await getStoredSupervisorReport()) ?? (await runSupervisorAgent());

  return {
    realtime: {
      viewsLast5Min,
      viewsLast30Min,
      viewsLast60Min,
      recentEvents: events60d.slice(0, 20),
      perMinuteSeries,
    },
    growth: {
      todayViews,
      yesterdayViews,
      dailyGrowthPct: calcGrowthPct(todayViews, yesterdayViews),
      last7DaysViews,
      prev7DaysViews,
      weeklyGrowthPct: calcGrowthPct(last7DaysViews, prev7DaysViews),
      last30DaysViews,
      prev30DaysViews,
      monthlyGrowthPct: calcGrowthPct(last30DaysViews, prev30DaysViews),
      dailySeries,
      weeklySeries,
      monthlySeries,
    },
    breakdowns: {
      byCategory,
      byAuthor,
      byCountry,
      byCity,
      byDevice,
      byReferrer,
    },
    topArticles,
    summary: {
      totalAllTimeViews,
      totalPublishedArticles: published.length,
      totalDrafts: drafts.length,
      totalWebStories: webStories.length,
      totalWebStoryViews,
      avgViewsPerArticle:
        published.length > 0 ? Math.round((totalAllTimeViews / published.length) * 10) / 10 : 0,
      ga4PropertyId: process.env.GA4_PROPERTY_ID || "570334324",
      gtmId: "GTM-MB7W8TXD",
      adsenseClientId: process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "ca-pub-1103646488342011",
      generatedAt: now.toISOString(),
    },
    gscSitemaps,
    indexingReport,
    seoGrowthReport,
    supervisorReport,
    publishedByDay,
  };
}
