import crypto from "node:crypto";
import type { Article, ArticleStatus, EditorAttestations, WebStory } from "@/types/news";

export const MAX_DAILY_PUBLISH_CAP = 10;
export const MAX_DAILY_WEB_STORY_CAP = 5;

export interface SeoGateResult {
  passed: boolean;
  score: number;
  reasons: string[];
}

export interface PublicationGateResult {
  allowed: boolean;
  reasons: string[];
  seoGate: SeoGateResult;
}

const TEMPLATE_MARKERS = [
  "editors should verify primary institutional statements",
  "ai draft:",
  "pending review",
];

/**
 * Deterministic SHA-256 hash of an article's material content so editor attestations
 * are bound to the exact reviewed text, sources, image, and byline.
 */
export function computeMaterialContentHash(article: Partial<Article>): string {
  const payload = {
    title: (article.title || "").trim(),
    subtitle: (article.subtitle || "").trim(),
    slug: (article.slug || "").trim(),
    content: (article.content || "").trim(),
    excerpt: (article.excerpt || "").trim(),
    category: article.category || "",
    authorId: (article.authorId || "").trim(),
    featuredImage: {
      url: (article.featuredImage?.url || "").trim(),
      alt: (article.featuredImage?.alt || "").trim(),
      credit: (article.featuredImage?.credit || "").trim(),
    },
    sourceUrls: (article.sourceUrls || []).map((s) => ({
      title: (s.title || "").trim(),
      url: (s.url || "").trim(),
      publisher: (s.publisher || "").trim(),
    })),
  };
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}

/**
 * Deterministic SHA-256 hash of a Web Story's material content.
 */
export function computeWebStoryContentHash(story: Partial<WebStory>): string {
  const payload = {
    title: (story.title || "").trim(),
    slug: (story.slug || "").trim(),
    coverImage: (story.coverImage || "").trim(),
    category: story.category || "",
    authorSlug: (story.authorSlug || "").trim(),
    articleSlug: (story.articleSlug || "").trim(),
    slides: (story.slides || []).map((s) => ({
      headline: (s.headline || "").trim(),
      text: (s.text || "").trim(),
      imageUrl: (s.imageUrl || "").trim(),
      credit: (s.credit || "").trim(),
    })),
  };
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}

/**
 * Daily publishing cap (maximum 10/day; never a quota to release unchecked work).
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

  return {
    dayNumber,
    dailyArticleLimit: MAX_DAILY_PUBLISH_CAP,
    dailyWebStoryLimit: 5,
  };
}

/**
 * Validates that all 4 required human editor attestations are literal `true`
 * and bound to the current material contentHash (when provided).
 * Note: Editor attestations are not automated proof of truth or AdSense approval.
 */
export function validateEditorAttestations(
  attestations?: Partial<EditorAttestations> | Record<string, unknown> | null,
  expectedContentHash?: string
): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!attestations || typeof attestations !== "object") {
    return {
      valid: false,
      reasons: ["Editor attestations are required before publication."],
    };
  }
  const att = attestations as Record<string, unknown>;
  if (att.sourcesVerified !== true) {
    reasons.push("Missing attestation: direct supporting source URLs and factual verification (must be boolean true).");
  }
  if (att.originalValueConfirmed !== true) {
    reasons.push("Missing attestation: original value beyond source summary (must be boolean true).");
  }
  if (att.imageRightsConfirmed !== true) {
    reasons.push("Missing attestation: image rights and attribution verified (must be boolean true).");
  }
  if (att.bylineAccurate !== true) {
    reasons.push("Missing attestation: accurate byline confirmed (must be boolean true).");
  }
  if (typeof att.attestedBy !== "string" || !att.attestedBy.trim()) {
    reasons.push("Missing recorded editor identity (attestedBy).");
  }
  if (typeof att.attestedAt !== "string" || Number.isNaN(Date.parse(att.attestedAt))) {
    reasons.push("Missing valid attestation timestamp (attestedAt).");
  }
  if (expectedContentHash) {
    if (typeof att.contentHash !== "string" || att.contentHash !== expectedContentHash) {
      reasons.push("Stale attestation: material content changed since last editor review; fresh attestation required.");
    }
  }
  return { valid: reasons.length === 0, reasons };
}

/**
 * Authoritative server-side publication gate enforced across all publish paths.
 */
export function validatePublicationGate(options: {
  article: Partial<Article>;
  targetStatus: ArticleStatus;
  existingArticle?: Partial<Article> | null;
  existingStatus?: ArticleStatus;
  isAutomated?: boolean;
  publishedToday?: number;
  dailyCap?: number;
}): PublicationGateResult {
  const {
    article,
    targetStatus,
    existingArticle,
    existingStatus = existingArticle?.status,
    isAutomated = false,
    publishedToday = 0,
    dailyCap = MAX_DAILY_PUBLISH_CAP,
  } = options;

  const seoGate = evaluateSeoPassGate(article);

  if (targetStatus !== "published") {
    return { allowed: true, reasons: [], seoGate };
  }

  const reasons: string[] = [];

  if (isAutomated) {
    reasons.push("Automated ingestion and scheduled jobs cannot publish; they may only create drafts.");
  }

  const currentHash = computeMaterialContentHash(article);
  const isNewTransitionToPublished = existingStatus !== "published";
  const canCompareExisting = existingArticle != null;
  const hasSubstantiveEditToPublished =
    existingStatus === "published" &&
    (!canCompareExisting ||
      computeMaterialContentHash(existingArticle) !== currentHash);

  if (isNewTransitionToPublished || hasSubstantiveEditToPublished) {
    const att = validateEditorAttestations(article.attestations, currentHash);
    if (!att.valid) {
      reasons.push(...att.reasons);
    }
  }

  if (isNewTransitionToPublished) {
    const effectiveCap = Math.min(MAX_DAILY_PUBLISH_CAP, dailyCap);
    if (publishedToday >= effectiveCap) {
      reasons.push(`Daily publication maximum (${effectiveCap}/day) reached.`);
    }
  }

  if (!seoGate.passed) {
    reasons.push(...seoGate.reasons);
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    seoGate,
  };
}

/**
 * Authoritative server-side publication gate for Web Stories.
 */
export function validateWebStoryPublicationGate(options: {
  story: Partial<WebStory>;
  targetStatus: "draft" | "published";
  existingStory?: Partial<WebStory> | null;
  existingStatus?: "draft" | "published";
  isAutomated?: boolean;
  webStoriesToday?: number;
  dailyCap?: number;
}): { allowed: boolean; reasons: string[] } {
  const {
    story,
    targetStatus,
    existingStory,
    existingStatus = existingStory?.status,
    isAutomated = false,
    webStoriesToday = 0,
    dailyCap = MAX_DAILY_WEB_STORY_CAP,
  } = options;

  if (targetStatus !== "published") {
    return { allowed: true, reasons: [] };
  }

  const reasons: string[] = [];

  if (isAutomated) {
    reasons.push("Automated jobs cannot publish Web Stories; they may only create drafts.");
  }

  if (!story.title || story.title.trim().length < 15) {
    reasons.push("Web Story title must be at least 15 characters.");
  }
  if (!story.coverImage || !story.coverImage.trim()) {
    reasons.push("Web Story coverImage is required.");
  }
  if (!Array.isArray(story.slides) || story.slides.length < 3) {
    reasons.push("Web Story must contain at least 3 slides.");
  }

  const currentHash = computeWebStoryContentHash(story);
  const isNewTransitionToPublished = existingStatus !== "published";
  const canCompareExisting = existingStory != null;
  const hasSubstantiveEditToPublished =
    existingStatus === "published" &&
    (!canCompareExisting || computeWebStoryContentHash(existingStory) !== currentHash);

  if (isNewTransitionToPublished || hasSubstantiveEditToPublished) {
    const att = validateEditorAttestations(story.attestations, currentHash);
    if (!att.valid) {
      reasons.push(...att.reasons);
    }
  }

  if (isNewTransitionToPublished) {
    const effectiveCap = Math.min(MAX_DAILY_WEB_STORY_CAP, dailyCap);
    if (webStoriesToday >= effectiveCap) {
      reasons.push(`Daily Web Story maximum (${effectiveCap}/day) reached.`);
    }
  }

  return {
    allowed: reasons.length === 0,
    reasons,
  };
}

/**
 * Editorial & SEO Pass Gate.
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
    reasons.push(
      `Article below local editorial depth target (${wordCount} words; editorial heuristic minimum 600 words, not a Google/AdSense policy rule).`
    );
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
