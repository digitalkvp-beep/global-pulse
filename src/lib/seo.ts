import type { Article, Author } from "@/types/news";

export const SITE_NAME = "Global Pulse";
export const SITE_TAGLINE = "Independent Journalism. Verified Reporting. Real-Time Analysis.";

export function getSiteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://globalpulsedaily.co.in"
  );
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

export function formatDisplayDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(d);
}

export function buildOrganizationJsonLd() {
  const baseUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    name: SITE_NAME,
    url: baseUrl,
    logo: {
      "@type": "ImageObject",
      url: `${baseUrl}/images/hero-summit.jpg`,
    },
    publishingPrinciples: `${baseUrl}/editorial-policy`,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "editorial",
      email: "desk@globalpulsedaily.co.in",
      url: `${baseUrl}/contact`,
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildWebSiteJsonLd() {
  const baseUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: ["Global Pulse Daily", "globalpulsedaily.co.in"],
    url: `${baseUrl}/`,
    inLanguage: "en",
    potentialAction: {
      "@type": "SearchAction",
      target: `${baseUrl}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildProfilePageJsonLd(author: Author, articleCount: number) {
  const baseUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: author.name,
      url: `${baseUrl}/author/${author.slug}`,
      description: author.bio,
      jobTitle: author.role,
      image: author.avatarUrl.startsWith("http")
        ? author.avatarUrl
        : `${baseUrl}${author.avatarUrl}`,
      interactionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/WriteAction",
        userInteractionCount: articleCount,
      },
    },
  };
}

export function buildNewsArticleJsonLd(article: Article, author: Author | null) {
  const baseUrl = getSiteUrl();
  const articleUrl = `${baseUrl}/article/${article.slug}`;
  const imageUrl = article.featuredImage.url.startsWith("http")
    ? article.featuredImage.url
    : `${baseUrl}${article.featuredImage.url}`;
  const wordCount = article.content.trim().split(/\s+/).filter(Boolean).length;

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    headline: article.title,
    description: article.seo.metaDescription || article.excerpt,
    image: [
      {
        "@type": "ImageObject",
        url: imageUrl,
        caption: article.featuredImage.alt || article.title,
      },
    ],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    articleSection: article.category,
    keywords: article.tags.join(", "),
    wordCount,
    inLanguage: "en",
    author: [
      {
        "@type": "Person",
        name: author?.name || article.authorName,
        url: `${baseUrl}/author/${article.authorSlug}`,
        jobTitle: author?.role || "Staff Journalist",
      },
    ],
    publisher: {
      "@type": "NewsMediaOrganization",
      name: SITE_NAME,
      url: baseUrl,
      logo: {
        "@type": "ImageObject",
        url: `${baseUrl}/images/hero-summit.jpg`,
      },
    },
    isAccessibleForFree: true,
  };
}
