import { NextResponse } from "next/server";
import {
  getArticleBySlug,
  getRelatedArticles,
  getTickerArticles,
} from "@/lib/repository";
import { renderAmpArticleHtml } from "@/lib/amp";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const article = await getArticleBySlug(slug);
  if (!article) {
    return new NextResponse("Article not found", { status: 404 });
  }

  const [related, breaking] = await Promise.all([
    getRelatedArticles(article, 4),
    getTickerArticles(5),
  ]);

  const html = renderAmpArticleHtml(article, related, breaking[0]);
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
