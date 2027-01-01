export type CategorySlug =
  | "trending"
  | "politics"
  | "tech"
  | "business"
  | "sports"
  | "world"
  | "science";

export interface CategoryInfo {
  slug: CategorySlug;
  name: string;
  description: string;
}

export const CATEGORIES: CategoryInfo[] = [
  {
    slug: "trending",
    name: "Trending",
    description: "Most-read stories and developing global coverage.",
  },
  {
    slug: "politics",
    name: "Politics",
    description: "Policy, governance, elections, and international diplomacy.",
  },
  {
    slug: "tech",
    name: "Tech",
    description: "Artificial intelligence, cybersecurity, consumer tech, and platforms.",
  },
  {
    slug: "business",
    name: "Business",
    description: "Markets, macroeconomics, corporate strategy, and trade.",
  },
  {
    slug: "sports",
    name: "Sports",
    description: "Global tournaments, leagues, analytics, and athlete profiles.",
  },
  {
    slug: "world",
    name: "World",
    description: "International affairs, regional dispatches, and climate policy.",
  },
  {
    slug: "science",
    name: "Science",
    description: "Research breakthroughs, space exploration, and public health.",
  },
];

export type ArticleStatus = "draft" | "published" | "scheduled" | "rejected";

export interface ArticleImage {
  url: string;
  alt: string;
  caption: string;
  credit?: string;
}

export interface SourceAttribution {
  title: string;
  url: string;
  publisher?: string;
}

export interface InternalLinkSuggestion {
  title: string;
  slug: string;
}

export interface ArticleSEO {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  internalLinks?: InternalLinkSuggestion[];
}

export interface EditorAttestations {
  sourcesVerified: boolean;
  originalValueConfirmed: boolean;
  imageRightsConfirmed: boolean;
  bylineAccurate: boolean;
  attestedBy: string;
  attestedAt: string;
  contentHash?: string;
  note?: string;
}

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  slug: string;
  content: string;
  excerpt: string;
  category: CategorySlug;
  tags: string[];
  featuredImage: ArticleImage;
  authorId: string;
  authorSlug: string;
  authorName: string;
  status: ArticleStatus;
  isBreaking?: boolean;
  isFeatured?: boolean;
  publishedAt: string;
  updatedAt: string;
  createdAt: string;
  scheduledFor?: string;
  sourceUrls: SourceAttribution[];
  sourceHash?: string;
  seo: ArticleSEO;
  attestations?: EditorAttestations;
  readingTimeMinutes: number;
  aiGenerated?: boolean;
  views?: number;
}

export interface Author {
  id: string;
  slug: string;
  name: string;
  role: string;
  bio: string;
  expertise: string[];
  avatarUrl: string;
  email: string;
  twitterHandle?: string;
  linkedinUrl?: string;
  credentials: string;
}

export interface FeedSource {
  id: string;
  name: string;
  url: string;
  category: CategorySlug;
  enabled: boolean;
  lastFetchedAt?: string;
}

export interface AutomationSettings {
  id: string;
  keywords: string[];
  excludedKeywords: string[];
  maxArticlesPerRun: number;
  defaultAuthorId: string;
  autoGenerateSeo: boolean;
  rampStartDate?: string;
  updatedAt: string;
}

export interface WebStorySlide {
  headline: string;
  text: string;
  imageUrl: string;
  credit?: string;
}

export interface WebStory {
  id: string;
  slug: string;
  title: string;
  coverImage: string;
  category: CategorySlug;
  authorName: string;
  authorSlug: string;
  articleSlug?: string;
  slides: WebStorySlide[];
  status: "published" | "draft";
  publishedAt: string;
  attestations?: EditorAttestations;
  views?: number;
}

export interface DashboardStats {
  drafts: number;
  published: number;
  scheduled: number;
  categories: number;
  totalViews: number;
}
