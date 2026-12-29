import { NextResponse } from "next/server";
import {
  getAllArticles,
  getAutomationSettings,
  getFeedSources,
  getPublishedArticles,
  getPublishedCountToday,
  getWebStoriesCountToday,
  saveArticle,
} from "@/lib/repository";
import {
  evaluateSeoPassGate,
  getDailyPublishSchedule,
} from "@/lib/seo-gate";
import { slugify } from "@/lib/seo";
import type { Article } from "@/types/news";

function isAuthorizedAgent(req: Request): boolean {
  const expected = process.env.AGENTS_API_KEY;
  if (!expected) return false;
  const authHeader = req.headers.get("authorization") || "";
  return authHeader === `Bearer ${expected}`;
}

export async function GET(req: Request) {
  if (!isAuthorizedAgent(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [feeds, settings, allArticles, published, publishedToday, webStoriesToday] =
    await Promise.all([
      getFeedSources(),
      getAutomationSettings(),
      getAllArticles(),
      getPublishedArticles({ limit: 50 }),
      getPublishedCountToday(),
      getWebStoriesCountToday(),
    ]);

  const schedule = getDailyPublishSchedule(settings.rampStartDate);

  const existingHashes = allArticles
    .map((a) => a.sourceHash)
    .filter((h): h is string => Boolean(h));

  const publishedIndex = published.map((a) => ({
    title: a.title,
    slug: a.slug,
    category: a.category,
    tags: a.tags.join(" "),
  }));

  return NextResponse.json({
    feeds: feeds.filter((f) => f.enabled),
    settings,
    existingHashes,
    publishedIndex,
    publishedToday,
    webStoriesToday,
    schedule,
  });
}

export async function POST(req: Request) {
  if (!isAuthorizedAgent(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<Article> & {
      autoPublish?: boolean;
    };
    if (!body.title?.trim()) {
      return NextResponse.json(
        { error: "Article title is required." },
        { status: 400 }
      );
    }

    const slug = body.slug ? slugify(body.slug) : slugify(body.title);
    const candidate: Partial<Article> = { ...body, slug };

    // 1. Run strict SEO & AdSense Pass Gate
    const gate = evaluateSeoPassGate(candidate);

    // 2. Check progressive daily publish ramp cap (10/day -> 20/day -> 30/day)
    const [settings, publishedToday] = await Promise.all([
      getAutomationSettings(),
      getPublishedCountToday(),
    ]);
    const schedule = getDailyPublishSchedule(settings.rampStartDate);
    const underDailyCap = publishedToday < schedule.dailyArticleLimit;

    const shouldPublish =
      body.autoPublish !== false && gate.passed && underDailyCap;

    const saved = await saveArticle({
      ...candidate,
      status: shouldPublish ? "published" : "draft",
      aiGenerated: true,
      publishedAt: shouldPublish ? new Date().toISOString() : undefined,
    });

    return NextResponse.json(
      {
        id: saved.id,
        status: saved.status,
        gate,
        publishedToday: shouldPublish ? publishedToday + 1 : publishedToday,
        dailyLimit: schedule.dailyArticleLimit,
        dayNumber: schedule.dayNumber,
        article: saved,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save article" },
      { status: 500 }
    );
  }
}
