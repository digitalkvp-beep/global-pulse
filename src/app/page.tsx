import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { AdSlot } from "@/components/AdSlot";
import { ShareButtons } from "@/components/ShareButtons";
import { getPublishedArticles, getTickerArticles } from "@/lib/repository";
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  formatDisplayDate,
  getSiteUrl,
} from "@/lib/seo";
import { CATEGORIES } from "@/types/news";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: {
    canonical: `${getSiteUrl()}/`,
    languages: {
      en: `${getSiteUrl()}/`,
      "x-default": `${getSiteUrl()}/`,
    },
  },
};

export default async function HomePage() {
  const [articles, breaking] = await Promise.all([
    getPublishedArticles(),
    getTickerArticles(10),
  ]);
  const orgJsonLd = buildOrganizationJsonLd();
  const webSiteJsonLd = buildWebSiteJsonLd();
  const featured = articles.find((a) => a.isFeatured) ?? articles[0];
  const latestSidebar = articles
    .filter((a) => a.id !== featured?.id)
    .slice(0, 4);
  const remaining = articles.filter((a) => a.id !== featured?.id);

  return (
    <div className="min-h-screen flex flex-col">
      <link rel="amphtml" href={`${getSiteUrl()}/amp`} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteJsonLd) }}
      />
      <SiteHeader breakingArticles={breaking} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Top Story + Latest Dispatches */}
        {featured ? (
          <section
            aria-label="Featured Top Story"
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-stone-200"
          >
            <div className="lg:col-span-8">
              <article className="group">
                <Link
                  href={`/article/${featured.slug}`}
                  className="block relative aspect-[16/9] rounded-lg overflow-hidden bg-stone-100 border border-stone-200"
                >
                  <img
                    src={featured.featuredImage.url}
                    alt={featured.featuredImage.alt || featured.title}
                    className="w-full h-full object-cover group-hover:scale-[1.015] transition-transform duration-300"
                  />
                </Link>
                <div className="mt-4">
                  <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wider">
                    <Link
                      href={`/category/${featured.category}`}
                      className="text-red-700 hover:underline"
                    >
                      {featured.category}
                    </Link>
                    <span className="text-stone-400">•</span>
                    <span className="text-stone-600">Featured Story</span>
                  </div>
                  <h1 className="font-serif text-2xl sm:text-4xl font-bold leading-tight text-stone-950 mt-2 group-hover:text-red-700 transition-colors">
                    <Link href={`/article/${featured.slug}`}>
                      {featured.title}
                    </Link>
                  </h1>
                  <p className="text-base sm:text-lg text-stone-600 mt-3 leading-relaxed">
                    {featured.subtitle}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
                    <Link
                      href={`/author/${featured.authorSlug}`}
                      className="font-semibold text-stone-800 hover:underline"
                    >
                      By {featured.authorName}
                    </Link>
                    <span>•</span>
                    <time dateTime={featured.publishedAt}>
                      {formatDisplayDate(featured.publishedAt)}
                    </time>
                    <span>•</span>
                    <span>{featured.readingTimeMinutes} min read</span>
                  </div>
                  <ShareButtons
                    title={featured.title}
                    url={`${getSiteUrl()}/article/${featured.slug}`}
                    compact
                  />
                </div>
              </article>
            </div>

            {/* Latest Dispatches Sidebar */}
            <aside className="lg:col-span-4 flex flex-col justify-between">
              <div className="bg-white border border-stone-200 rounded-lg p-5">
                <h2 className="font-serif text-xl font-bold text-stone-950 pb-3 border-b border-stone-200">
                  Latest Dispatches
                </h2>
                <div className="divide-y divide-stone-100">
                  {latestSidebar.map((item) => (
                    <article key={item.id} className="py-3.5 first:pt-3 last:pb-0">
                      <Link
                        href={`/category/${item.category}`}
                        className="text-[11px] font-bold uppercase tracking-wider text-red-700 hover:underline"
                      >
                        {item.category}
                      </Link>
                      <h3 className="font-serif text-base font-bold text-stone-900 leading-snug mt-1 hover:text-red-700 transition-colors">
                        <Link href={`/article/${item.slug}`}>{item.title}</Link>
                      </h3>
                      <div className="mt-1.5 flex items-center justify-between text-xs text-stone-500">
                        <Link
                          href={`/author/${item.authorSlug}`}
                          className="hover:underline"
                        >
                          {item.authorName}
                        </Link>
                        <span>{item.readingTimeMinutes}m read</span>
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              <AdSlot slotName="Home Sidebar Rectangle" format="rectangle" />
            </aside>
          </section>
        ) : (
          <div className="py-16 text-center text-stone-500">
            New stories are being prepared. Please check back shortly.
          </div>
        )}

        <AdSlot slotName="Front Page Leaderboard" format="leaderboard" />

        {/* Top Headlines Grid */}
        {remaining.length > 0 && (
          <section aria-label="More Top Stories" className="mt-8">
            <div className="flex items-center justify-between border-b-2 border-stone-900 pb-2 mb-6">
              <h2 className="font-serif text-2xl font-bold text-stone-950">
                Top Headlines
              </h2>
              <Link
                href="/category/trending"
                className="text-xs font-semibold uppercase tracking-wider text-red-700 hover:underline"
              >
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {remaining.slice(0, 6).map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          </section>
        )}

        {/* Category Sections */}
        <div className="mt-14 space-y-12">
          {CATEGORIES.filter((c) =>
            ["politics", "tech", "business", "sports"].includes(c.slug)
          ).map((cat) => {
            const catArticles = articles.filter((a) => a.category === cat.slug);
            if (catArticles.length === 0) return null;
            return (
              <section key={cat.slug} aria-label={cat.name}>
                <div className="flex items-center justify-between border-b border-stone-300 pb-2 mb-5">
                  <div>
                    <h2 className="font-serif text-2xl font-bold text-stone-950">
                      {cat.name}
                    </h2>
                    <p className="text-xs text-stone-500">{cat.description}</p>
                  </div>
                  <Link
                    href={`/category/${cat.slug}`}
                    className="text-xs font-semibold uppercase tracking-wider text-red-700 hover:underline shrink-0"
                  >
                    More {cat.name} →
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {catArticles.slice(0, 3).map((article) => (
                    <ArticleCard key={article.id} article={article} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
