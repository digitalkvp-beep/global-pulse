import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getAllArticles,
  getDashboardStats,
  saveArticle,
} from "@/lib/repository";
import { slugify } from "@/lib/seo";
import { evaluateSeoPassGate } from "@/lib/seo-gate";
import type { Article, ArticleStatus } from "@/types/news";

export async function GET(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status") as ArticleStatus | null;

  const [articles, stats] = await Promise.all([
    getAllArticles(statusParam || undefined),
    getDashboardStats(),
  ]);

  return NextResponse.json({ articles, stats });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<Article>;
    if (!body.title?.trim()) {
      return NextResponse.json(
        { error: "Headline (title) is required." },
        { status: 400 }
      );
    }

    const slug = body.slug?.trim() ? slugify(body.slug) : slugify(body.title);
    if (body.status === "published") {
      const gate = evaluateSeoPassGate({ ...body, slug });
      if (!gate.passed) {
        return NextResponse.json(
          {
            error: `SEO/AdSense Gate failed (${gate.score}%): ${gate.reasons.join(" ")}`,
            gate,
          },
          { status: 422 }
        );
      }
    }
    const saved = await saveArticle({ ...body, slug });
    return NextResponse.json({ article: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save article" },
      { status: 500 }
    );
  }
}
