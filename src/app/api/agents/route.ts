import { NextResponse } from "next/server";
import {
  getAllArticles,
  getAutomationSettings,
  getFeedSources,
  getPublishedArticles,
  saveArticle,
} from "@/lib/repository";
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

  const [feeds, settings, allArticles, published] = await Promise.all([
    getFeedSources(),
    getAutomationSettings(),
    getAllArticles(),
    getPublishedArticles({ limit: 50 }),
  ]);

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
  });
}

export async function POST(req: Request) {
  if (!isAuthorizedAgent(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<Article>;
    if (!body.title?.trim()) {
      return NextResponse.json(
        { error: "Article title is required." },
        { status: 400 }
      );
    }

    const saved = await saveArticle({
      ...body,
      slug: body.slug ? slugify(body.slug) : slugify(body.title),
      status: "draft", // STRICT: Agents can NEVER auto-publish
      aiGenerated: true,
    });

    return NextResponse.json({ id: saved.id, article: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save draft" },
      { status: 500 }
    );
  }
}
