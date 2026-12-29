import type { Metadata } from "next";
import Link from "next/link";
import { Layers } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { AdSlot } from "@/components/AdSlot";
import { getTickerArticles, getWebStories } from "@/lib/repository";
import { formatDisplayDate, getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Visual Web Stories",
  description:
    "Swipeable visual news stories covering trending global headlines, technology, business, and sports.",
  alternates: {
    canonical: `${getSiteUrl()}/web-stories`,
  },
};

export default async function WebStoriesPage() {
  const [stories, breaking] = await Promise.all([
    getWebStories(30),
    getTickerArticles(10),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader breakingArticles={breaking} activeCategory="web-stories" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="border-b-2 border-stone-900 pb-4 mb-8 flex items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-red-700">
              <Layers className="w-3.5 h-3.5" />
              Visual Dispatches
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-stone-950 mt-1">
              Web Stories
            </h1>
            <p className="text-stone-600 mt-1.5 text-sm">
              Tap through fast, visual summaries of today&apos;s top verified
              stories.
            </p>
          </div>
        </div>

        <AdSlot slotName="Web Stories Top" format="leaderboard" />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {stories.map((story) => (
            <Link
              key={story.id}
              href={`/web-stories/${story.slug}`}
              className="group relative aspect-[9/16] rounded-xl overflow-hidden bg-stone-900 border border-stone-200 shadow-sm hover:shadow-md transition-all"
            >
              <img
                src={story.coverImage}
                alt={story.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-red-700 text-white text-[10px] font-bold uppercase tracking-wider">
                  {story.category}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-black/50 text-white text-[10px]">
                  {story.slides.length} slides
                </span>
              </div>
              <div className="absolute bottom-3 left-3 right-3 text-white">
                <h2 className="font-serif text-base font-bold leading-snug line-clamp-3 group-hover:text-red-200 transition-colors">
                  {story.title}
                </h2>
                <p className="text-[11px] text-stone-300 mt-1.5">
                  {formatDisplayDate(story.publishedAt)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
