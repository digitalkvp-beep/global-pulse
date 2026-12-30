import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Award, Mail } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { getAuthorBySlug, getPublishedArticles, getTickerArticles } from "@/lib/repository";

export const dynamic = "force-dynamic";

import { buildProfilePageJsonLd, getSiteUrl } from "@/lib/seo";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const author = await getAuthorBySlug(slug);
  if (!author) return { title: "Author Not Found" };
  return {
    title: `${author.name} — ${author.role}`,
    description: author.bio,
    alternates: {
      canonical: `${getSiteUrl()}/author/${author.slug}`,
    },
  };
}

export default async function AuthorPage({ params }: PageProps) {
  const { slug } = await params;
  const author = await getAuthorBySlug(slug);
  if (!author) notFound();

  const [articles, breaking] = await Promise.all([
    getPublishedArticles({ authorSlug: author.slug }),
    getTickerArticles(10),
  ]);
  const profileJsonLd = buildProfilePageJsonLd(author, articles.length);

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd) }}
      />
      <SiteHeader breakingArticles={breaking} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10">
        <section className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row gap-6 items-start">
          <img
            src={author.avatarUrl}
            alt={author.name}
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-2 border-stone-200 shrink-0"
          />
          <div className="flex-1">
            <span className="text-xs font-bold uppercase tracking-wider text-red-700">
              Editorial Staff Profile
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-stone-950 mt-1">
              {author.name}
            </h1>
            <p className="text-base font-medium text-stone-700 mt-1">
              {author.role}
            </p>
            <p className="text-stone-600 mt-4 leading-relaxed max-w-3xl">
              {author.bio}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-stone-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                <Award className="w-4 h-4" />
                {author.credentials}
              </span>
              <a
                href={`mailto:${author.email}`}
                className="inline-flex items-center gap-1.5 hover:text-red-700"
              >
                <Mail className="w-4 h-4" />
                {author.email}
              </a>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {author.expertise.map((topic) => (
                <span
                  key={topic}
                  className="px-3 py-1 bg-stone-100 text-stone-700 text-xs font-medium rounded-full"
                >
                  {topic}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="font-serif text-2xl font-bold text-stone-950 border-b border-stone-200 pb-3 mb-6">
            Articles by {author.name} ({articles.length})
          </h2>
          {articles.length === 0 ? (
            <p className="text-stone-500">No published articles yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {articles.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
