import Link from "next/link";
import { Search, ShieldCheck } from "lucide-react";
import { CATEGORIES, type Article } from "@/types/news";

interface SiteHeaderProps {
  breakingArticles?: Article[];
  activeCategory?: string;
  initialSearch?: string;
}

export function SiteHeader({
  breakingArticles = [],
  activeCategory,
  initialSearch = "",
}: SiteHeaderProps) {
  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  return (
    <header className="bg-white border-b border-stone-200 sticky top-0 z-40">
      {/* Top utility bar */}
      <div className="bg-stone-950 text-stone-200 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-medium text-stone-300">{todayLabel}</span>
            <span className="hidden sm:inline text-stone-600">|</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Editorial Standards
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/about"
              className="hover:text-white transition-colors hidden sm:inline"
            >
              About
            </Link>
            <Link
              href="/editorial-policy"
              className="hover:text-white transition-colors hidden sm:inline"
            >
              Editorial Policy
            </Link>
            <Link
              href="/admin"
              className="text-stone-300 hover:text-white font-medium transition-colors"
            >
              Newsroom Admin
            </Link>
          </div>
        </div>
      </div>

      {/* Breaking & Top 10 Trending News Ticker */}
      {breakingArticles.length > 0 && (
        <div className="bg-red-700 text-white text-xs sm:text-sm overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center gap-3">
            <span className="shrink-0 bg-white text-red-700 font-bold uppercase tracking-wider px-2 py-0.5 text-[11px] rounded-xs z-10">
              Breaking · Top {Math.min(10, breakingArticles.length)}
            </span>
            <div className="gp-ticker-wrapper relative flex-1 overflow-hidden">
              <div className="gp-ticker-track items-center gap-6 whitespace-nowrap">
                {[...breakingArticles.slice(0, 10), ...breakingArticles.slice(0, 10)].map(
                  (item, idx) => (
                    <Link
                      key={`${item.id}-${idx}`}
                      href={`/article/${item.slug}`}
                      className="inline-flex items-center gap-6 hover:underline font-medium"
                    >
                      <span>{item.title}</span>
                      <span className="text-red-300 text-xs" aria-hidden="true">
                        •
                      </span>
                    </Link>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Masthead */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-baseline justify-between">
          <Link href="/" className="group">
            <span className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-stone-950">
              Global <span className="text-red-700">Pulse</span>
            </span>
            <span className="block text-[11px] uppercase tracking-[0.2em] text-stone-500 mt-0.5">
              Independent News &amp; Analysis
            </span>
          </Link>
        </div>

        {/* Search form */}
        <form
          action="/search"
          method="GET"
          className="flex items-center w-full md:w-80 border border-stone-300 rounded-md bg-stone-50 focus-within:bg-white focus-within:border-stone-900 transition-colors"
        >
          <input
            type="search"
            name="q"
            defaultValue={initialSearch}
            placeholder="Search headlines, topics, tags..."
            aria-label="Search Global Pulse"
            className="w-full bg-transparent px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Submit search"
            className="px-3 py-2 text-stone-600 hover:text-stone-950 transition-colors"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Category Navigation */}
      <nav
        aria-label="News Categories"
        className="border-t border-stone-200 bg-stone-50/70"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto py-2 text-sm">
          <Link
            href="/"
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
              !activeCategory
                ? "bg-stone-900 text-white"
                : "text-stone-700 hover:bg-stone-200/70"
            }`}
          >
            Front Page
          </Link>
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.slug;
            return (
              <Link
                key={cat.slug}
                href={`/category/${cat.slug}`}
                className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? "bg-red-700 text-white"
                    : "text-stone-700 hover:bg-stone-200/70"
                }`}
              >
                {cat.name}
              </Link>
            );
          })}
          <Link
            href="/web-stories"
            className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors ${
              activeCategory === "web-stories"
                ? "bg-red-700 text-white"
                : "text-red-700 hover:bg-red-50"
            }`}
          >
            Web Stories
          </Link>
        </div>
      </nav>
    </header>
  );
}
