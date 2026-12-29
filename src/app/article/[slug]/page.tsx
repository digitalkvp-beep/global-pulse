import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import { Clock, ExternalLink, RefreshCw, Tag, UserCheck } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { AdSlot } from "@/components/AdSlot";
import { ArticleCard } from "@/components/ArticleCard";
import { ShareButtons } from "@/components/ShareButtons";
import { ViewTracker } from "@/components/ViewTracker";
import {
  getArticleBySlug,
  getAuthorBySlug,
  getRelatedArticles,
  getTickerArticles,
} from "@/lib/repository";
import {
  SITE_NAME,
  buildBreadcrumbJsonLd,
  buildNewsArticleJsonLd,
  formatDisplayDate,
  getSiteUrl,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) {
    return { title: "Article Not Found" };
  }

  const baseUrl = getSiteUrl();
  const url = `${baseUrl}/article/${article.slug}`;
  const ogImage = article.featuredImage.url.startsWith("http")
    ? article.featuredImage.url
    : `${baseUrl}${article.featuredImage.url}`;

  return {
    title: article.seo.metaTitle || article.title,
    description: article.seo.metaDescription || article.excerpt,
    keywords: article.tags,
    authors: [{ name: article.authorName, url: `${baseUrl}/author/${article.authorSlug}` }],
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: article.seo.metaTitle || article.title,
      description: article.seo.metaDescription || article.excerpt,
      siteName: SITE_NAME,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      section: article.category,
      tags: article.tags,
      images: [
        {
          url: ogImage,
          alt: article.featuredImage.alt || article.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: article.seo.metaTitle || article.title,
      description: article.seo.metaDescription || article.excerpt,
      images: [ogImage],
    },
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();

  const [author, related, breaking] = await Promise.all([
    getAuthorBySlug(article.authorSlug),
    getRelatedArticles(article, 3),
    getTickerArticles(10),
  ]);
  const htmlContent = await marked.parse(article.content, { async: true });
  const jsonLd = buildNewsArticleJsonLd(article, author);
  const baseUrl = getSiteUrl();
  const articleUrl = `${baseUrl}/article/${article.slug}`;
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: `${baseUrl}/` },
    { name: article.category, url: `${baseUrl}/category/${article.category}` },
    { name: article.title, url: articleUrl },
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <link rel="amphtml" href={`${baseUrl}/amp/article/${article.slug}`} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <ViewTracker slug={article.slug} />

      <SiteHeader
        breakingArticles={breaking}
        activeCategory={article.category}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Main Article Column */}
          <article className="lg:col-span-8">
            {/* Breadcrumb */}
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500 mb-4"
            >
              <Link href="/" className="hover:text-stone-900">
                Home
              </Link>
              <span>/</span>
              <Link
                href={`/category/${article.category}`}
                className="text-red-700 hover:underline"
              >
                {article.category}
              </Link>
            </nav>

            {/* Headline & Sub-headline */}
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.15] text-stone-950">
              {article.title}
            </h1>
            {article.subtitle && (
              <p className="text-lg sm:text-xl text-stone-600 mt-4 leading-relaxed">
                {article.subtitle}
              </p>
            )}

            {/* Byline & Timestamps */}
            <div className="mt-6 py-4 border-y border-stone-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm">
              <div className="flex items-center gap-3">
                <img
                  src={author?.avatarUrl || "/images/hero-summit.jpg"}
                  alt={article.authorName}
                  className="w-10 h-10 rounded-full object-cover border border-stone-200"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-stone-500">By</span>
                    <Link
                      href={`/author/${article.authorSlug}`}
                      className="font-semibold text-stone-950 hover:text-red-700 hover:underline"
                    >
                      {article.authorName}
                    </Link>
                    <UserCheck
                      className="w-3.5 h-3.5 text-emerald-600"
                      aria-label="Verified Journalist"
                    />
                  </div>
                  {author?.role && (
                    <p className="text-xs text-stone-500">{author.role}</p>
                  )}
                </div>
              </div>

              <div className="text-xs text-stone-500 space-y-1 sm:text-right">
                <div className="flex items-center sm:justify-end gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    Published:{" "}
                    <time dateTime={article.publishedAt}>
                      {formatDisplayDate(article.publishedAt)}
                    </time>
                  </span>
                </div>
                <div className="flex items-center sm:justify-end gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>
                    Updated:{" "}
                    <time dateTime={article.updatedAt}>
                      {formatDisplayDate(article.updatedAt)}
                    </time>
                  </span>
                </div>
              </div>
            </div>

            {/* Featured Image with Alt Text & Caption */}
            <figure className="mt-6">
              <div className="relative aspect-[16/9] rounded-lg overflow-hidden bg-stone-100 border border-stone-200">
                <img
                  src={article.featuredImage.url}
                  alt={article.featuredImage.alt || article.title}
                  className="w-full h-full object-cover"
                />
              </div>
              {(article.featuredImage.caption || article.featuredImage.credit) && (
                <figcaption className="mt-2 text-xs text-stone-500 leading-relaxed flex flex-wrap justify-between gap-2">
                  <span>{article.featuredImage.caption}</span>
                  {article.featuredImage.credit && (
                    <span className="font-medium text-stone-600">
                      Credit: {article.featuredImage.credit}
                    </span>
                  )}
                </figcaption>
              )}
            </figure>

            <AdSlot slotName="Article Top In-Feed" format="in-article" />

            <ShareButtons title={article.title} url={articleUrl} />

            {/* Article Body */}
            <div
              className="article-prose mt-4"
              dangerouslySetInnerHTML={{ __html: htmlContent }}
            />

            {/* Internal Links Suggested Block */}
            {article.seo.internalLinks &&
              article.seo.internalLinks.length > 0 && (
                <div className="my-8 p-5 bg-stone-100 border-l-4 border-red-700 rounded-r-md">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700 mb-2">
                    Further Reading on Global Pulse
                  </h2>
                  <ul className="space-y-1.5 text-sm">
                    {article.seo.internalLinks.map((link) => (
                      <li key={link.slug}>
                        <Link
                          href={`/article/${link.slug}`}
                          className="font-medium text-red-700 hover:underline"
                        >
                          → {link.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            {/* Tags */}
            {article.tags.length > 0 && (
              <div className="mt-8 pt-6 border-t border-stone-200 flex flex-wrap items-center gap-2">
                <Tag className="w-4 h-4 text-stone-400" />
                {article.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/search?q=${encodeURIComponent(tag)}`}
                    className="px-3 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium rounded-full transition-colors"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-stone-200">
              <p className="text-xs font-semibold text-stone-600 mb-1">
                Enjoyed this dispatch? Share it on WhatsApp or X:
              </p>
              <ShareButtons title={article.title} url={articleUrl} />
            </div>
            <ShareButtons title={article.title} url={articleUrl} stickyMobile />

            {/* Source Attribution Block (Google News / E-E-A-T) */}
            {article.sourceUrls.length > 0 && (
              <section
                aria-label="Sources and References"
                className="mt-8 p-5 bg-white border border-stone-200 rounded-lg"
              >
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-800 mb-3">
                  Primary Sources &amp; Attribution
                </h2>
                <ul className="space-y-2 text-sm">
                  {article.sourceUrls.map((src, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <ExternalLink className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-red-700 hover:underline font-medium"
                      >
                        {src.title}
                        {src.publisher ? ` (${src.publisher})` : ""}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Author E-E-A-T Box */}
            {author && (
              <section
                aria-label="About the Author"
                className="mt-8 p-5 bg-stone-50 border border-stone-200 rounded-lg flex flex-col sm:flex-row gap-4"
              >
                <img
                  src={author.avatarUrl}
                  alt={author.name}
                  className="w-16 h-16 rounded-full object-cover border border-stone-300 shrink-0"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/author/${author.slug}`}
                      className="font-serif text-lg font-bold text-stone-950 hover:text-red-700 hover:underline"
                    >
                      {author.name}
                    </Link>
                    <span className="text-xs px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-medium">
                      {author.role}
                    </span>
                  </div>
                  <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                    {author.bio}
                  </p>
                  <p className="text-xs text-stone-500 mt-2">
                    Credentials: {author.credentials}
                  </p>
                </div>
              </section>
            )}
          </article>

          {/* Right Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            <AdSlot slotName="Article Sidebar Top" format="rectangle" />

            <div className="bg-white border border-stone-200 rounded-lg p-5">
              <h2 className="font-serif text-lg font-bold text-stone-950 pb-3 border-b border-stone-200">
                Editorial Standards
              </h2>
              <p className="text-xs text-stone-600 mt-3 leading-relaxed">
                Global Pulse follows strict verification and source-attribution
                standards. Every report is reviewed by an editor prior to
                publication.
              </p>
              <Link
                href="/editorial-policy"
                className="inline-block mt-3 text-xs font-semibold text-red-700 hover:underline"
              >
                Read our Editorial Policy →
              </Link>
            </div>
          </aside>
        </div>

        {/* Related Articles Block */}
        {related.length > 0 && (
          <section
            aria-label="Related Coverage"
            className="mt-14 pt-8 border-t border-stone-300"
          >
            <h2 className="font-serif text-2xl font-bold text-stone-950 mb-6">
              Related Coverage
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {related.map((rel) => (
                <ArticleCard key={rel.id} article={rel} />
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
