-- Cloudflare D1 Schema for Global Pulse
CREATE TABLE IF NOT EXISTS authors (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  bio TEXT NOT NULL,
  expertise TEXT NOT NULL, -- JSON array
  avatarUrl TEXT NOT NULL,
  email TEXT NOT NULL,
  twitterHandle TEXT,
  linkedinUrl TEXT,
  credentials TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  content TEXT NOT NULL,
  excerpt TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT NOT NULL, -- JSON array
  featuredImage TEXT NOT NULL, -- JSON object
  authorId TEXT NOT NULL,
  authorSlug TEXT NOT NULL,
  authorName TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  isBreaking INTEGER NOT NULL DEFAULT 0,
  isFeatured INTEGER NOT NULL DEFAULT 0,
  publishedAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  scheduledFor TEXT,
  sourceUrls TEXT NOT NULL, -- JSON array
  sourceHash TEXT,
  seo TEXT NOT NULL, -- JSON object
  readingTimeMinutes INTEGER NOT NULL DEFAULT 3,
  aiGenerated INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_articles_status_published ON articles(status, publishedAt DESC);
CREATE INDEX IF NOT EXISTS idx_articles_category_status ON articles(category, status, publishedAt DESC);
CREATE INDEX IF NOT EXISTS idx_articles_author_status ON articles(authorSlug, status, publishedAt DESC);
CREATE INDEX IF NOT EXISTS idx_articles_source_hash ON articles(sourceHash);

CREATE TABLE IF NOT EXISTS feed_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  lastFetchedAt TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY,
  keywords TEXT NOT NULL, -- JSON array
  excludedKeywords TEXT NOT NULL, -- JSON array
  maxArticlesPerRun INTEGER NOT NULL DEFAULT 5,
  defaultAuthorId TEXT NOT NULL,
  autoGenerateSeo INTEGER NOT NULL DEFAULT 1,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS web_stories (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  coverImage TEXT NOT NULL,
  category TEXT NOT NULL,
  authorName TEXT NOT NULL,
  authorSlug TEXT NOT NULL,
  articleSlug TEXT,
  slides TEXT NOT NULL, -- JSON array of WebStorySlide
  status TEXT NOT NULL DEFAULT 'published',
  publishedAt TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_web_stories_published ON web_stories(status, publishedAt DESC);

CREATE TABLE IF NOT EXISTS view_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  title TEXT,
  category TEXT,
  country TEXT,
  city TEXT,
  device TEXT,
  referrer TEXT,
  viewedAt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_view_events_viewedAt ON view_events(viewedAt DESC);
CREATE INDEX IF NOT EXISTS idx_view_events_slug ON view_events(slug, viewedAt DESC);
