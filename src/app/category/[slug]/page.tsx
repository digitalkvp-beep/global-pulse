import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { AdSlot } from "@/components/AdSlot";
import { getPublishedArticles, getTickerArticles } from "@/lib/repository";
import { CATEGORIES, type CategorySlug } from "@/types/news";

export const dynamic = "force-dynamic";

import { buildBreadcrumbJsonLd, getSiteUrl } from "@/lib/seo";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = CATEGORIES.find((c) => c.slug === slug);
  if (!cat) return { title: "Category Not Found" };
  return {
    title: `${cat.name} News`,
    description: cat.description,
    alternates: {
      canonical: `${getSiteUrl()}/category/${cat.slug}`,
    },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const category = CATEGORIES.find((c) => c.slug === slug);
  if (!category) notFound();

  const [articles, breaking] = await Promise.all([
    getPublishedArticles({ category: category.slug as CategorySlug }),
    getTickerArticles(10),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <link rel="amphtml" href={`${getSiteUrl()}/amp/category/${category.slug}`} />
      <SiteHeader
        breakingArticles={breaking}
        activeCategory={category.slug}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="border-b-2 border-stone-900 pb-4 mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-red-700">
            Section
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-stone-950 mt-1">
            {category.name}
          </h1>
          <p className="text-stone-600 mt-2">{category.description}</p>
        </div>

        <AdSlot slotName={`Category ${category.name} Top`} format="leaderboard" />

        {articles.length === 0 ? (
          <p className="text-stone-500 py-12 text-center">
            No published articles in {category.name} yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
