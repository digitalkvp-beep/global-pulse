import type { Article } from "@/types/news";

export interface SeoGateResult {
  passed: boolean;
  score: number;
  reasons: string[];
}

const TEMPLATE_MARKERS = [
  "editors should verify primary institutional statements",
  "ai draft:",
  "pending review",
];

/**
 * Progressive daily publishing cap to protect AdSense & Google News standing:
 * - Days 1–10:  10 posts/day
 * - Days 11–25: 20 posts/day (after 10 days, +15 days ramp)
 * - Days 26+:   30 posts/day
 */
export function getDailyPublishSchedule(rampStartIso?: string): {
  dayNumber: number;
  dailyArticleLimit: number;
  dailyWebStoryLimit: number;
} {
  const startMs = rampStartIso
    ? new Date(rampStartIso).getTime()
    : new Date("2026-12-29T00:00:00Z").getTime();
  const elapsedDays = Math.max(
    0,
    Math.floor((Date.now() - startMs) / (24 * 60 * 60 * 1000))
  );
  const dayNumber = elapsedDays + 1;

  let dailyArticleLimit = 10;
  if (dayNumber > 25) {
    dailyArticleLimit = 30;
  } else if (dayNumber > 10) {
    dailyArticleLimit = 20;
  }

  return {
    dayNumber,
    dailyArticleLimit,
    dailyWebStoryLimit: 5,
  };
}

/**
 * Strict SEO & AdSense Pass Gate.
 * An automated article is auto-published ONLY if it passes all checks.
 * Otherwise it is held as status='draft' so thin/template content never goes live.
 */
export function evaluateSeoPassGate(article: Partial<Article>): SeoGateResult {
  const reasons: string[] = [];
  const title = (article.title || "").trim();
  const subtitle = (article.subtitle || "").trim();
  const excerpt = (article.excerpt || "").trim();
  const content = (article.content || "").trim();
  const slug = (article.slug || "").trim();
  const metaTitle = (article.seo?.metaTitle || "").trim();
  const metaDesc = (article.seo?.metaDescription || "").trim();
  const focusKw = (article.seo?.focusKeyword || "").trim();
  const tags = article.tags || [];
  const sources = article.sourceUrls || [];
  const imgUrl = (article.featuredImage?.url || "").trim();
  const imgAlt = (article.featuredImage?.alt || "").trim();

  if (title.length < 20 || title.length > 130) {
    reasons.push("Headline must be 20-130 characters.");
  }
  if (/\s+[-|–—]\s+(BBC|CNN|Reuters|AP News|NBC News|CBS News|ABC News|Bloomberg|CNBC|Financial Times|Los Angeles Times|Newsweek|Gizmodo|MacRumors|9to5Google|9to5Mac|AppleInsider|VentureBeat)$/i.test(title)) {
    reasons.push("Headline must not contain external publisher suffix.");
  }
  if (subtitle.length < 20) {
    reasons.push("Sub-headline must be at least 20 characters.");
  }
  if (excerpt.length < 40) {
    reasons.push("Excerpt must be at least 40 characters.");
  }

  const wordCount = content.split(/\s+/).filter(Boolean).length;
  if (wordCount < 600) {
    reasons.push(`Article too thin (${wordCount} words; minimum 600 required for AdSense).`);
  }

  const headingCount = (content.match(/^##\s+/gm) || []).length;
  if (headingCount < 2) {
    reasons.push("Article must include at least 2 '##' subheadings.");
  }

  const lowerBlob = `${title}\n${content}`.toLowerCase();
  if (TEMPLATE_MARKERS.some((m) => lowerBlob.includes(m))) {
    reasons.push("Article contains fallback/placeholder template text (requires full AI rewrite).");
  }

  if (slug.length < 3 || !/^[a-z0-9-]+$/.test(slug)) {
    reasons.push("URL slug must be lowercase alphanumeric with hyphens.");
  }
  if (metaTitle.length < 20 || metaTitle.length > 70) {
    reasons.push("SEO Meta Title must be 20-70 characters.");
  }
  if (metaDesc.length < 60 || metaDesc.length > 170) {
    reasons.push("SEO Meta Description must be 60-170 characters.");
  }
  if (!focusKw) {
    reasons.push("SEO Focus Keyword is required.");
  }
  if (tags.length < 2) {
    reasons.push("At least 2 tags are required.");
  }
  if (sources.length < 1 || !sources[0]?.url?.startsWith("http")) {
    reasons.push("At least 1 valid primary source attribution URL is required.");
  }
  if (!imgUrl || !imgAlt) {
    reasons.push("Featured image URL and alt text are required.");
  }

  const totalChecks = 13;
  const passedChecks = totalChecks - reasons.length;
  const score = Math.max(0, Math.round((passedChecks / totalChecks) * 100));

  return {
    passed: reasons.length === 0,
    score,
    reasons,
  };
}
