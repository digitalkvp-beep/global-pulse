import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import {
  deleteArticle,
  getArticleById,
  saveArticle,
} from "@/lib/repository";
import { slugify } from "@/lib/seo";
import { evaluateSeoPassGate } from "@/lib/seo-gate";
import type { Article } from "@/types/news";

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Context) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const article = await getArticleById(id);
  if (!article) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }
  return NextResponse.json({ article });
}

export async function PATCH(req: Request, { params }: Context) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const existing = await getArticleById(id);
  if (!existing) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  try {
    const body = (await req.json()) as Partial<Article>;
    const slug = body.slug ? slugify(body.slug) : existing.slug;
    const merged = { ...existing, ...body, slug };
    if (merged.status === "published") {
      const gate = evaluateSeoPassGate(merged);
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
    const saved = await saveArticle({ ...body, id, slug });
    return NextResponse.json({ article: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, { params }: Context) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  await deleteArticle(id);
  return NextResponse.json({ deleted: true });
}
