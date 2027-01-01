import { NextResponse } from "next/server";
import {
  getWebStoriesCountToday,
  saveWebStory,
} from "@/lib/repository";
import { slugify } from "@/lib/seo";
import type { WebStory } from "@/types/news";

function isAuthorizedAgent(req: Request): boolean {
  const expected = process.env.AGENTS_API_KEY;
  if (!expected) return false;
  const authHeader = req.headers.get("authorization") || "";
  return authHeader === `Bearer ${expected}`;
}

export async function POST(req: Request) {
  if (!isAuthorizedAgent(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const todayCount = await getWebStoriesCountToday();
    if (todayCount >= 5) {
      return NextResponse.json(
        { skipped: true, reason: "Daily Web Stories limit (5/day) reached." },
        { status: 200 }
      );
    }

    const body = (await req.json()) as Partial<WebStory>;
    if (!body.title?.trim() || !body.slides?.length) {
      return NextResponse.json(
        { error: "Title and slides are required." },
        { status: 400 }
      );
    }

    const slug = body.slug ? slugify(body.slug) : slugify(body.title);
    const story: WebStory = {
      id: body.id || `ws-${Date.now()}`,
      slug,
      title: body.title.trim(),
      coverImage: body.coverImage || "/images/hero-summit.jpg",
      category: body.category || "trending",
      authorName: body.authorName || "Sofia Alvarez",
      authorSlug: body.authorSlug || "sofia-alvarez",
      articleSlug: body.articleSlug,
      slides: body.slides.slice(0, 8),
      status: "draft",
      publishedAt: new Date().toISOString(),
      views: 0,
    };

    const saved = await saveWebStory(story, { isAutomated: true });
    return NextResponse.json(
      { id: saved.id, webStoriesToday: todayCount + 1, story: saved },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save Web Story" },
      { status: 500 }
    );
  }
}
