"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, Layers, Save } from "lucide-react";
import type { WebStory } from "@/types/news";

interface WebStoriesAdminClientProps {
  initialStories: WebStory[];
  initialTodayCount: number;
  dailyLimit: number;
}

export function WebStoriesAdminClient({
  initialStories,
  initialTodayCount,
  dailyLimit,
}: WebStoriesAdminClientProps) {
  const router = useRouter();
  const [stories, setStories] = useState<WebStory[]>(initialStories);
  const [todayCount, setTodayCount] = useState(initialTodayCount);
  const [tab, setTab] = useState<"draft" | "published" | "all">("draft");
  const [selectedId, setSelectedId] = useState<string>(
    initialStories.find((s) => s.status === "draft")?.id ??
      initialStories[0]?.id ??
      ""
  );

  const selected = stories.find((s) => s.id === selectedId) ?? null;

  const [title, setTitle] = useState(selected?.title ?? "");
  const [coverImage, setCoverImage] = useState(selected?.coverImage ?? "");
  const [slides, setSlides] = useState(selected?.slides ?? []);
  const [sourcesVerified, setSourcesVerified] = useState(
    selected?.attestations?.sourcesVerified ?? false
  );
  const [originalValueConfirmed, setOriginalValueConfirmed] = useState(
    selected?.attestations?.originalValueConfirmed ?? false
  );
  const [imageRightsConfirmed, setImageRightsConfirmed] = useState(
    selected?.attestations?.imageRightsConfirmed ?? false
  );
  const [bylineAccurate, setBylineAccurate] = useState(
    selected?.attestations?.bylineAccurate ?? false
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function selectStory(story: WebStory) {
    setSelectedId(story.id);
    setTitle(story.title);
    setCoverImage(story.coverImage);
    setSlides(story.slides);
    setSourcesVerified(story.attestations?.sourcesVerified ?? false);
    setOriginalValueConfirmed(story.attestations?.originalValueConfirmed ?? false);
    setImageRightsConfirmed(story.attestations?.imageRightsConfirmed ?? false);
    setBylineAccurate(story.attestations?.bylineAccurate ?? false);
    setError("");
    setMessage("");
  }

  const allAttested =
    sourcesVerified &&
    originalValueConfirmed &&
    imageRightsConfirmed &&
    bylineAccurate;

  async function saveStoryStatus(targetStatus: "draft" | "published") {
    if (!selected) return;
    setError("");
    setMessage("");
    if (targetStatus === "published" && !allAttested) {
      setError("All 4 Editor Attestations must be confirmed before publishing.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/web-stories/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          coverImage: coverImage.trim(),
          slides,
          status: targetStatus,
          attestations: allAttested
            ? {
                sourcesVerified,
                originalValueConfirmed,
                imageRightsConfirmed,
                bylineAccurate,
              }
            : undefined,
        }),
      });
      const data = (await res.json()) as { story?: WebStory; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to update Web Story");

      const refreshRes = await fetch("/api/admin/web-stories");
      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          stories: WebStory[];
          webStoriesToday: number;
        };
        setStories(refreshed.stories);
        setTodayCount(refreshed.webStoriesToday);
      }
      setMessage(
        targetStatus === "published"
          ? "Web Story published live!"
          : "Web Story draft saved."
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  }

  const visible =
    tab === "all" ? stories : stories.filter((s) => s.status === tab);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-stone-950 flex items-center gap-2">
            <Layers className="w-6 h-6 text-red-700" />
            Web Stories Review &amp; Publish Queue
          </h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Automated Web Stories are held as drafts. Published today:{" "}
            <strong>
              {todayCount}/{dailyLimit}
            </strong>
          </p>
        </div>
        <div className="flex gap-1.5 bg-white border border-stone-200 rounded-lg p-1 text-xs">
          {(["draft", "published", "all"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded font-semibold capitalize cursor-pointer ${
                tab === t
                  ? "bg-stone-900 text-white"
                  : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              {t} ({t === "all" ? stories.length : stories.filter((s) => s.status === t).length})
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Story List */}
        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-lg divide-y divide-stone-100 max-h-[70vh] overflow-y-auto">
          {visible.length === 0 ? (
            <p className="p-6 text-xs text-stone-500 text-center">
              No Web Stories in this queue.
            </p>
          ) : (
            visible.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => selectStory(st)}
                className={`w-full text-left p-4 hover:bg-stone-50 transition-colors cursor-pointer ${
                  st.id === selectedId ? "bg-stone-100/80" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-xs text-stone-900 line-clamp-1">
                    {st.title}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                      st.status === "published"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {st.status}
                  </span>
                </div>
                <div className="text-[11px] text-stone-500 mt-1">
                  {st.category} · {st.authorName} · {st.slides.length} slides
                </div>
              </button>
            ))
          )}
        </div>

        {/* Review & Attestation Editor */}
        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-lg p-5 space-y-4">
          {!selected ? (
            <p className="text-xs text-stone-500">
              Select a Web Story from the left to review and publish.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Reviewing: {selected.id}
                </span>
                {selected.status === "published" && (
                  <Link
                    href={`/web-stories/${selected.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline"
                  >
                    View Live Story
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              {error && (
                <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}
              {message && (
                <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {message}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Story Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Cover Image URL
                </label>
                <input
                  type="text"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 rounded text-xs font-mono"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-stone-700">
                  Slides ({slides.length})
                </div>
                {slides.map((sl, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded bg-stone-50 border border-stone-200 space-y-1.5"
                  >
                    <input
                      type="text"
                      value={sl.headline}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, headline: e.target.value } : item
                          )
                        )
                      }
                      placeholder={`Slide ${idx + 1} headline`}
                      className="w-full px-2 py-1 border border-stone-300 rounded text-xs bg-white font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={sl.text}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, text: e.target.value } : item
                          )
                        )
                      }
                      className="w-full px-2 py-1 border border-stone-300 rounded text-xs bg-white"
                    />
                  </div>
                ))}
              </div>

              {/* Required Editor Attestations */}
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
                  Attestations are recorded with your editor session and are not automated proof of truth or AdSense approval.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveStoryStatus("draft")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving || !allAttested}
                  onClick={() => saveStoryStatus("published")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Publish Web Story
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
