import { NextResponse } from "next/server";
import { getPublishedArticles, getTickerArticles } from "@/lib/repository";
import { renderAmpListingHtml } from "@/lib/amp";
import { SITE_NAME, SITE_TAGLINE, getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const [articles, breaking] = await Promise.all([
    getPublishedArticles(),
    getTickerArticles(5),
  ]);

  const html = renderAmpListingHtml({
    pageTitle: `${SITE_NAME} — ${SITE_TAGLINE} (AMP)`,
    description:
      "Fast AMP mobile edition of Global Pulse Daily — breaking news, AI, markets, business, science, and sports.",
    canonicalUrl: `${getSiteUrl()}/`,
    articles,
    breaking: breaking[0],
  });

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
    },
  });
}
