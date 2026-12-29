import { NextResponse } from "next/server";
import { getPublishedArticles, getTickerArticles } from "@/lib/repository";
import { renderAmpListingHtml } from "@/lib/amp";
import { SITE_NAME, getSiteUrl } from "@/lib/seo";
import { CATEGORIES, type CategorySlug } from "@/types/news";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const category = CATEGORIES.find((c) => c.slug === slug);
  if (!category) {
    return new NextResponse("Category not found", { status: 404 });
  }

  const [articles, breaking] = await Promise.all([
    getPublishedArticles({ category: category.slug as CategorySlug }),
    getTickerArticles(5),
  ]);

  const html = renderAmpListingHtml({
    pageTitle: `${category.name} News | ${SITE_NAME} (AMP)`,
    description: category.description,
    canonicalUrl: `${getSiteUrl()}/category/${category.slug}`,
    articles,
    activeCategory: category.slug,
    breaking: breaking[0],
  });

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
    },
  });
}
