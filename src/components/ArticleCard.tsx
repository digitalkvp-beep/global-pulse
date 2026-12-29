import Link from "next/link";
import type { Article } from "@/types/news";
import { formatDisplayDate } from "@/lib/seo";

interface ArticleCardProps {
  article: Article;
  compact?: boolean;
}

export function ArticleCard({ article, compact = false }: ArticleCardProps) {
  return (
    <article className="group flex flex-col bg-white border border-stone-200 rounded-lg overflow-hidden hover:border-stone-400 transition-colors">
      {!compact && (
        <Link
          href={`/article/${article.slug}`}
          className="relative aspect-[16/9] w-full overflow-hidden bg-stone-100"
        >
          <img
            src={article.featuredImage.url}
            alt={article.featuredImage.alt || article.title}
            className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            loading="lazy"
          />
        </Link>
      )}
      <div className="p-4 sm:p-5 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-xs mb-2">
          <Link
            href={`/category/${article.category}`}
            className="font-bold uppercase tracking-wider text-red-700 hover:underline"
          >
            {article.category}
          </Link>
          <span className="text-stone-500">
            {article.readingTimeMinutes} min read
          </span>
        </div>

        <h3 className="font-serif text-lg sm:text-xl font-bold leading-snug text-stone-950 group-hover:text-red-700 transition-colors">
          <Link href={`/article/${article.slug}`}>{article.title}</Link>
        </h3>

        {!compact && (
          <p className="text-sm text-stone-600 mt-2 line-clamp-2 leading-relaxed">
            {article.excerpt}
          </p>
        )}

        <div className="mt-auto pt-4 flex items-center justify-between text-xs text-stone-500 border-t border-stone-100">
          <Link
            href={`/author/${article.authorSlug}`}
            className="font-medium text-stone-700 hover:text-stone-950 hover:underline"
          >
            By {article.authorName}
          </Link>
          <time dateTime={article.publishedAt}>
            {formatDisplayDate(article.publishedAt)}
          </time>
        </div>
      </div>
    </article>
  );
}
