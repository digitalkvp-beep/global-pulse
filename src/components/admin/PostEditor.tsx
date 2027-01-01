"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { marked } from "marked";
import {
  ArrowLeft,
  Bold,
  CheckCircle2,
  Eye,
  Heading2,
  Italic,
  Link2,
  List,
  Plus,
  Quote,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import {
  CATEGORIES,
  type Article,
  type Author,
  type CategorySlug,
  type SourceAttribution,
} from "@/types/news";

interface PostEditorProps {
  article: Article | null;
  authors: Author[];
}

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

export function PostEditor({ article, authors }: PostEditorProps) {
  const router = useRouter();
  const isNew = !article;

  const [title, setTitle] = useState(article?.title ?? "");
  const [subtitle, setSubtitle] = useState(article?.subtitle ?? "");
  const [slug, setSlug] = useState(article?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [content, setContent] = useState(article?.content ?? "");
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [category, setCategory] = useState<CategorySlug>(
    article?.category ?? "trending"
  );
  const [tagsInput, setTagsInput] = useState(
    (article?.tags ?? []).join(", ")
  );
  const [authorId, setAuthorId] = useState(
    article?.authorId ?? authors[0]?.id ?? ""
  );
  const [imageUrl, setImageUrl] = useState(
    article?.featuredImage.url ?? "/images/hero-summit.jpg"
  );
  const [imageAlt, setImageAlt] = useState(
    article?.featuredImage.alt ?? ""
  );
  const [imageCaption, setImageCaption] = useState(
    article?.featuredImage.caption ?? ""
  );
  const [imageCredit, setImageCredit] = useState(
    article?.featuredImage.credit ?? "Global Pulse"
  );
  const [isBreaking, setIsBreaking] = useState(article?.isBreaking ?? false);
  const [isFeatured, setIsFeatured] = useState(article?.isFeatured ?? false);
  const [sourceUrls, setSourceUrls] = useState<SourceAttribution[]>(
    article?.sourceUrls ?? []
  );

  // SEO fields
  const [metaTitle, setMetaTitle] = useState(article?.seo.metaTitle ?? "");
  const [metaDescription, setMetaDescription] = useState(
    article?.seo.metaDescription ?? ""
  );
  const [focusKeyword, setFocusKeyword] = useState(
    article?.seo.focusKeyword ?? ""
  );

  // Required Editor Attestations before publication
  const [sourcesVerified, setSourcesVerified] = useState(
    article?.attestations?.sourcesVerified ?? false
  );
  const [originalValueConfirmed, setOriginalValueConfirmed] = useState(
    article?.attestations?.originalValueConfirmed ?? false
  );
  const [imageRightsConfirmed, setImageRightsConfirmed] = useState(
    article?.attestations?.imageRightsConfirmed ?? false
  );
  const [bylineAccurate, setBylineAccurate] = useState(
    article?.attestations?.bylineAccurate ?? false
  );
  const allAttested =
    sourcesVerified &&
    originalValueConfirmed &&
    imageRightsConfirmed &&
    bylineAccurate;

  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const previewHtml = useMemo(() => {
    if (!previewMode) return "";
    return marked.parse(content || "", { async: false }) as string;
  }, [content, previewMode]);

  function handleTitleChange(val: string) {
    setTitle(val);
    if (!slugTouched) {
      setSlug(toSlug(val));
    }
  }

  function insertMarkdown(prefix: string, suffix = "") {
    const textarea = document.getElementById(
      "gp-content-editor"
    ) as HTMLTextAreaElement | null;
    if (!textarea) {
      setContent((prev) => `${prev}\n${prefix}${suffix}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end) || "text";
    const next =
      content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);
  }

  async function saveWithStatus(targetStatus: "draft" | "published") {
    setError("");
    setMessage("");
    if (!title.trim()) {
      setError("Headline is required.");
      return;
    }
    if (targetStatus === "published" && article?.status !== "published" && !allAttested) {
      setError(
        "All 4 Editor Attestations must be confirmed before publishing."
      );
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        slug: slug.trim() || toSlug(title),
        content,
        excerpt: excerpt.trim() || subtitle.trim(),
        category,
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        authorId,
        featuredImage: {
          url: imageUrl.trim() || "/images/hero-summit.jpg",
          alt: imageAlt.trim() || title.trim(),
          caption: imageCaption.trim(),
          credit: imageCredit.trim(),
        },
        isBreaking,
        isFeatured,
        sourceUrls: sourceUrls.filter((s) => s.title.trim() && s.url.trim()),
        status: targetStatus,
        publishedAt:
          targetStatus === "published" && article?.status !== "published"
            ? new Date().toISOString()
            : article?.publishedAt,
        seo: {
          metaTitle: metaTitle.trim() || title.trim(),
          metaDescription: metaDescription.trim() || excerpt.trim() || subtitle.trim(),
          focusKeyword: focusKeyword.trim(),
          internalLinks: article?.seo.internalLinks,
        },
        attestations: allAttested
          ? {
              sourcesVerified,
              originalValueConfirmed,
              imageRightsConfirmed,
              bylineAccurate,
            }
          : undefined,
      };

      const res = await fetch(
        isNew ? "/api/admin/articles" : `/api/admin/articles/${article.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save article.");

      setMessage(
        targetStatus === "published"
          ? "Article published live!"
          : "Draft saved successfully."
      );
      if (isNew && data.article?.id) {
        router.push(`/admin/editor/${data.article.id}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRejectDelete() {
    if (isNew) {
      router.push("/admin");
      return;
    }
    if (!confirm(`Reject and delete "${title}"?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/articles/${article.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/admin");
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  const displayMetaTitle = metaTitle || title || "Article Headline — Global Pulse";
  const displayMetaDesc =
    metaDescription ||
    excerpt ||
    subtitle ||
    "Read the latest verified reporting and analysis on Global Pulse.";
  const displaySlug = slug || "article-slug";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-950"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Editorial Queue
        </Link>
        {article?.status === "published" && (
          <Link
            href={`/article/${article.slug}`}
            target="_blank"
            className="text-xs font-semibold text-red-700 hover:underline"
          >
            View Live Article →
          </Link>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main WordPress-style Editor Column */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                Headline
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Enter compelling, factual headline..."
                className="w-full px-3 py-2.5 border border-stone-300 rounded-md font-serif text-xl font-bold text-stone-950 focus:outline-none focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-500 mb-1">
                Permalink Slug
              </label>
              <div className="flex items-center border border-stone-300 rounded-md bg-stone-50 overflow-hidden text-xs">
                <span className="px-3 py-2 text-stone-500 border-r border-stone-200 select-none">
                  /article/
                </span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  className="w-full px-3 py-2 bg-white text-stone-800 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-500 mb-1">
                Sub-headline (Dek)
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="One-sentence summary of the key development..."
                className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm text-stone-800 focus:outline-none focus:border-stone-900"
              />
            </div>

            {/* Rich Markdown Editor */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-200 mb-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertMarkdown("\n## ", "")}
                    title="Heading 2"
                    className="p-1.5 rounded hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <Heading2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("**", "**")}
                    title="Bold"
                    className="p-1.5 rounded hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <Bold className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("*", "*")}
                    title="Italic"
                    className="p-1.5 rounded hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <Italic className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("\n- ", "")}
                    title="Bullet List"
                    className="p-1.5 rounded hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("\n> ", "")}
                    title="Blockquote"
                    className="p-1.5 rounded hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <Quote className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("[", "](https://)")}
                    title="Link"
                    className="p-1.5 rounded hover:bg-stone-100 text-stone-700 cursor-pointer"
                  >
                    <Link2 className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {previewMode ? "Edit Markdown" : "Live Preview"}
                </button>
              </div>

              {previewMode ? (
                <div
                  className="article-prose min-h-[340px] p-4 border border-stone-200 rounded-md bg-stone-50/40"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              ) : (
                <textarea
                  id="gp-content-editor"
                  rows={16}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write or refine the article in Markdown..."
                  className="w-full p-3 border border-stone-300 rounded-md text-sm font-mono leading-relaxed text-stone-900 focus:outline-none focus:border-stone-900"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Excerpt (shown on homepage &amp; category cards)
              </label>
              <textarea
                rows={2}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:border-stone-900"
              />
            </div>
          </div>

          {/* Built-in SEO Box + Google Search Snippet Preview */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-200 pb-3">
              <Search className="w-4 h-4 text-red-700" />
              <h2 className="font-serif text-lg font-bold text-stone-950">
                SEO &amp; Google Search Snippet
              </h2>
            </div>

            {/* Live Google SERP Preview */}
            <div className="p-4 rounded-md bg-stone-50 border border-stone-200">
              <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-1.5">
                Live Google Search Preview
              </div>
              <div className="text-xs text-stone-600">
                https://globalpulsedaily.co.in › article › {displaySlug}
              </div>
              <div className="text-lg text-[#1a0dab] font-medium leading-snug mt-0.5 line-clamp-1">
                {displayMetaTitle}
              </div>
              <div className="text-xs text-stone-600 mt-1 line-clamp-2 leading-relaxed">
                {displayMetaDesc}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label className="font-semibold text-stone-700">
                    Meta Title
                  </label>
                  <span
                    className={
                      displayMetaTitle.length > 60
                        ? "text-amber-600 font-semibold"
                        : "text-stone-400"
                    }
                  >
                    {displayMetaTitle.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="SEO title..."
                  className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Focus Keyword
                </label>
                <input
                  type="text"
                  value={focusKeyword}
                  onChange={(e) => setFocusKeyword(e.target.value)}
                  placeholder="e.g. digital customs accord"
                  className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:border-stone-900"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="font-semibold text-stone-700">
                  Meta Description
                </label>
                <span
                  className={
                    displayMetaDesc.length > 160
                      ? "text-amber-600 font-semibold"
                      : "text-stone-400"
                  }
                >
                  {displayMetaDesc.length}/160
                </span>
              </div>
              <textarea
                rows={2}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="Concise summary for search engines..."
                className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm focus:outline-none focus:border-stone-900"
              />
            </div>
          </div>
        </div>

        {/* Right Sidebar (WordPress Meta Boxes) */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Publish Box */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h2 className="font-bold text-sm text-stone-900">Publish</h2>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold capitalize bg-stone-100 text-stone-700">
                {article?.status ?? "new draft"}
              </span>
            </div>

            <div className="space-y-2 text-xs text-stone-600">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isBreaking}
                  onChange={(e) => setIsBreaking(e.target.checked)}
                />
                Show in Breaking News Ticker
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                Feature as Front Page Top Story
              </label>
            </div>

            <div className="p-3 rounded-md bg-amber-50/70 border border-amber-200 space-y-2 text-[11px] text-stone-800">
              <div className="font-bold text-amber-950 uppercase tracking-wider text-[10px]">
                Editor Attestations (Required to Publish)
              </div>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sourcesVerified}
                  onChange={(e) => setSourcesVerified(e.target.checked)}
                  className="mt-0.5"
                />
                <span>Direct supporting source URLs &amp; facts verified</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={originalValueConfirmed}
                  onChange={(e) => setOriginalValueConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>Original journalistic value confirmed</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={imageRightsConfirmed}
                  onChange={(e) => setImageRightsConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>Image rights &amp; attribution verified</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bylineAccurate}
                  onChange={(e) => setBylineAccurate(e.target.checked)}
                  className="mt-0.5"
                />
                <span>Accurate byline confirmed</span>
              </label>
              <p className="text-[10px] text-amber-900/90 leading-snug pt-1 border-t border-amber-200">
                Attestations are recorded with your editor account and are not automated proof of truth or AdSense approval.
              </p>
              {article?.attestations?.attestedBy && (
                <p className="text-[10px] text-emerald-800 font-medium">
                  Last attested by {article.attestations.attestedBy}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => saveWithStatus("draft")}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-800 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving || (article?.status !== "published" && !allAttested)}
                onClick={() => saveWithStatus("published")}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Publish Now
              </button>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleRejectDelete}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reject / Delete
            </button>
          </div>

          {/* Taxonomy & Author */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-4">
            <h2 className="font-bold text-sm text-stone-900 border-b border-stone-200 pb-2">
              Category, Author &amp; Tags
            </h2>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategorySlug)}
                className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Author Byline (E-E-A-T)
              </label>
              <select
                value={authorId}
                onChange={(e) => setAuthorId(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm bg-white"
              >
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {a.role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="AI, Semiconductors, Trade"
                className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm"
              />
            </div>
          </div>

          {/* Featured Image */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
            <h2 className="font-bold text-sm text-stone-900 border-b border-stone-200 pb-2">
              Featured Image
            </h2>
            {imageUrl && (
              <img
                src={imageUrl}
                alt={imageAlt || "Preview"}
                className="w-full aspect-[16/9] object-cover rounded border border-stone-200"
              />
            )}
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="/images/hero-summit.jpg"
              className="w-full px-3 py-1.5 border border-stone-300 rounded-md text-xs"
            />
            <input
              type="text"
              value={imageAlt}
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder="Alt text (accessibility & SEO)"
              className="w-full px-3 py-1.5 border border-stone-300 rounded-md text-xs"
            />
            <input
              type="text"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              placeholder="Editorial caption"
              className="w-full px-3 py-1.5 border border-stone-300 rounded-md text-xs"
            />
            <input
              type="text"
              value={imageCredit}
              onChange={(e) => setImageCredit(e.target.value)}
              placeholder="Photo credit"
              className="w-full px-3 py-1.5 border border-stone-300 rounded-md text-xs"
            />
          </div>

          {/* Source Attribution */}
          <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <h2 className="font-bold text-sm text-stone-900">
                Source Attribution
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSourceUrls((prev) => [
                    ...prev,
                    { title: "", url: "", publisher: "" },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Source
              </button>
            </div>
            {sourceUrls.map((src, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded bg-stone-50 border border-stone-200 space-y-1.5"
              >
                <input
                  type="text"
                  value={src.title}
                  onChange={(e) =>
                    setSourceUrls((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, title: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Source title"
                  className="w-full px-2 py-1 border border-stone-300 rounded text-xs bg-white"
                />
                <input
                  type="url"
                  value={src.url}
                  onChange={(e) =>
                    setSourceUrls((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, url: e.target.value } : item
                      )
                    )
                  }
                  placeholder="https://..."
                  className="w-full px-2 py-1 border border-stone-300 rounded text-xs bg-white"
                />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
