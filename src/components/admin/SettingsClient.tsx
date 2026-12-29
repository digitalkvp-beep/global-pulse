"use client";

import { useState } from "react";
import { Plus, Rss, Save, Trash2 } from "lucide-react";
import {
  CATEGORIES,
  type Author,
  type AutomationSettings,
  type CategorySlug,
  type FeedSource,
} from "@/types/news";

interface SettingsClientProps {
  initialFeeds: FeedSource[];
  initialSettings: AutomationSettings;
  authors: Author[];
}

export function SettingsClient({
  initialFeeds,
  initialSettings,
  authors,
}: SettingsClientProps) {
  const [feeds, setFeeds] = useState<FeedSource[]>(initialFeeds);
  const [settings, setSettings] = useState<AutomationSettings>(initialSettings);

  const [newFeedName, setNewFeedName] = useState("");
  const [newFeedUrl, setNewFeedUrl] = useState("");
  const [newFeedCat, setNewFeedCat] = useState<CategorySlug>("trending");

  const [keywordsText, setKeywordsText] = useState(
    initialSettings.keywords.join(", ")
  );
  const [excludedText, setExcludedText] = useState(
    initialSettings.excludedKeywords.join(", ")
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  async function handleAddFeed(e: React.FormEvent) {
    e.preventDefault();
    if (!newFeedName.trim() || !newFeedUrl.trim()) return;
    setSaving(true);
    try {
      const feedSource: FeedSource = {
        id: `feed-${Date.now()}`,
        name: newFeedName.trim(),
        url: newFeedUrl.trim(),
        category: newFeedCat,
        enabled: true,
      };
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedSource }),
      });
      if (res.ok) {
        const data = await res.json();
        setFeeds(data.feedSources);
        setNewFeedName("");
        setNewFeedUrl("");
        setNotice("RSS feed source added.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleFeed(feed: FeedSource) {
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        feedSource: { ...feed, enabled: !feed.enabled },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setFeeds(data.feedSources);
    }
  }

  async function handleDeleteFeed(id: string) {
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleteFeedId: id }),
    });
    if (res.ok) {
      const data = await res.json();
      setFeeds(data.feedSources);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            ...settings,
            keywords: keywordsText
              .split(",")
              .map((k) => k.trim())
              .filter(Boolean),
            excludedKeywords: excludedText
              .split(",")
              .map((k) => k.trim())
              .filter(Boolean),
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setNotice("Automation settings saved.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-950">
          RSS Feeds &amp; Automation Settings
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Configure the news feeds and target keywords monitored by the hourly
          automation agents. All ingested stories are saved as drafts for human
          review.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {/* RSS Sources */}
      <section className="bg-white border border-stone-200 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-stone-200 pb-3">
          <Rss className="w-4 h-4 text-red-700" />
          <h2 className="font-serif text-lg font-bold text-stone-950">
            Configured RSS / Google News Feeds
          </h2>
        </div>

        <div className="divide-y divide-stone-100">
          {feeds.map((feed) => (
            <div
              key={feed.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-stone-900">
                    {feed.name}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-stone-100 text-[11px] uppercase font-semibold text-stone-600">
                    {feed.category}
                  </span>
                </div>
                <p className="text-xs text-stone-500 truncate mt-0.5">
                  {feed.url}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleFeed(feed)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    feed.enabled
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-stone-200 text-stone-600"
                  }`}
                >
                  {feed.enabled ? "Enabled" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteFeed(feed.id)}
                  className="p-1.5 rounded text-red-700 hover:bg-red-50 cursor-pointer"
                  title="Remove feed"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddFeed}
          className="pt-4 border-t border-stone-200 grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            type="text"
            required
            value={newFeedName}
            onChange={(e) => setNewFeedName(e.target.value)}
            placeholder="Feed name (e.g. Reuters Tech)"
            className="px-3 py-2 border border-stone-300 rounded-md text-sm"
          />
          <input
            type="url"
            required
            value={newFeedUrl}
            onChange={(e) => setNewFeedUrl(e.target.value)}
            placeholder="https://news.google.com/rss/..."
            className="sm:col-span-2 px-3 py-2 border border-stone-300 rounded-md text-sm"
          />
          <div className="flex gap-2">
            <select
              value={newFeedCat}
              onChange={(e) => setNewFeedCat(e.target.value as CategorySlug)}
              className="px-2 py-2 border border-stone-300 rounded-md text-sm bg-white flex-1"
            >
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold rounded-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </form>
      </section>

      {/* Automation Keywords & Policy */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-stone-200 rounded-lg p-6 space-y-4"
      >
        <h2 className="font-serif text-lg font-bold text-stone-950 border-b border-stone-200 pb-3">
          Agent Pipeline Keywords &amp; Guardrails
        </h2>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Priority Topic Keywords (comma-separated)
          </label>
          <input
            type="text"
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1">
            Excluded / Blocked Keywords (AdSense safety filter)
          </label>
          <input
            type="text"
            value={excludedText}
            onChange={(e) => setExcludedText(e.target.value)}
            className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Max Drafts Per Hourly Run
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={settings.maxArticlesPerRun}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  maxArticlesPerRun: Number(e.target.value) || 5,
                })
              }
              className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Default Desk Author
            </label>
            <select
              value={settings.defaultAuthorId}
              onChange={(e) =>
                setSettings({ ...settings, defaultAuthorId: e.target.value })
              }
              className="w-full px-3 py-2 border border-stone-300 rounded-md text-sm bg-white"
            >
              {authors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-semibold rounded-md cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Save Automation Settings
        </button>
      </form>
    </div>
  );
}
