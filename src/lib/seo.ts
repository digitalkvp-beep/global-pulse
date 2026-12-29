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

export function buildNewsArticleJsonLd(article: Article, author: Author | null) {
  const baseUrl = getSiteUrl();
  const articleUrl = `${baseUrl}/article/${article.slug}`;
  const imageUrl = article.featuredImage.url.startsWith("http")
    ? article.featuredImage.url
    : `${baseUrl}${article.featuredImage.url}`;

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    headline: article.title,
    description: article.seo.metaDescription || article.excerpt,
    image: [imageUrl],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt || article.publishedAt,
    articleSection: article.category,
    keywords: article.tags.join(", "),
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
