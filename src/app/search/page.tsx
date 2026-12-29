import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { getPublishedArticles } from "@/lib/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search News",
  description: "Search Global Pulse headlines, topics, and verified reporting.",
  robots: { index: false, follow: true },
};

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = "" } = await searchParams;
  const [results, allPublished] = await Promise.all([
    getPublishedArticles({ search: q }),
    getPublishedArticles({ limit: 5 }),
  ]);
  const breaking = allPublished.filter((a) => a.isBreaking);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader breakingArticles={breaking} initialSearch={q} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="border-b border-stone-200 pb-4 mb-8">
          <h1 className="font-serif text-3xl font-bold text-stone-950">
            {q ? `Search results for “${q}”` : "Search Global Pulse"}
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            {results.length} {results.length === 1 ? "article" : "articles"} found
          </p>
        </div>

        {results.length === 0 ? (
          <p className="text-stone-500 py-12 text-center">
            No matching articles found. Try searching for another keyword or
            browse a section above.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
