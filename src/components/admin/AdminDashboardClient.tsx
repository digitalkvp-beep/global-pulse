"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileText,
  Trash2,
} from "lucide-react";
import type { Article, ArticleStatus, DashboardStats } from "@/types/news";

interface AdminDashboardClientProps {
  initialArticles: Article[];
  initialStats: DashboardStats;
}

function formatPostTimeIst(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return (
    d.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }) + " IST"
  );
}

function getNextHourlyIst(): string {
  const now = new Date();
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      now.getUTCHours() + 1,
      0,
      0
    )
  );
  return formatPostTimeIst(next.toISOString());
}

export function AdminDashboardClient({
  initialArticles,
  initialStats,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [articles, setArticles] = useState<Article[]>(initialArticles);
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [activeTab, setActiveTab] = useState<"all" | ArticleStatus>("draft");
  const [sortByViews, setSortByViews] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredBase =
    activeTab === "all"
      ? articles
      : articles.filter((a) => a.status === activeTab);

  const filtered = sortByViews
    ? [...filteredBase].sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
    : filteredBase;

  async function refreshData() {
    const res = await fetch("/api/admin/articles");
    if (res.ok) {
      const data = await res.json();
      setArticles(data.articles);
      setStats(data.stats);
    }
  }

  async function handlePublishNow(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/articles/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "published",
          publishedAt: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        await refreshData();
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Reject and permanently delete "${title}"?`)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/articles/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await refreshData();
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  const statCards = [
    {
      label: "Total Article Views",
      value: (stats.totalViews ?? 0).toLocaleString(),
      icon: Eye,
      accent: "text-red-700 bg-red-50 border-red-200",
    },
    {
      label: "Drafts (AI Review Queue)",
      value: stats.drafts,
      icon: FileText,
      accent: "text-amber-700 bg-amber-50 border-amber-200",
    },
    {
      label: "Published Articles",
      value: stats.published,
      icon: CheckCircle2,
      accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Scheduled",
      value: stats.scheduled,
      icon: CalendarClock,
      accent: "text-blue-700 bg-blue-50 border-blue-200",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-950">
          Newsroom Overview &amp; Analytics
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Track article views, review AI-generated drafts before publication,
          and manage live stories.
        </p>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-stone-200 rounded-lg p-5 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-stone-500">
                  {card.label}
                </p>
                <p className="text-3xl font-bold text-stone-950 mt-1">
                  {card.value}
                </p>
              </div>
              <div className={`p-3 rounded-lg border ${card.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Top Performing Posts & Category Views Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-lg p-5">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-3">
            <h2 className="font-serif text-lg font-bold text-stone-950">
              Top Viewed Articles
            </h2>
            <span className="text-xs text-stone-500">Live from Cloudflare D1</span>
          </div>
          <div className="space-y-3">
            {[...articles]
              .filter((a) => a.status === "published")
              .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
              .slice(0, 5)
              .map((art, i) => (
                <div
                  key={art.id}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-stone-100 text-stone-700 text-xs font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <Link
                      href={`/admin/editor/${art.id}`}
                      className="font-medium text-stone-900 hover:text-red-700 truncate"
                    >
                      {art.title}
                    </Link>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-full shrink-0">
                    <Eye className="w-3 h-3 text-stone-500" />
                    {(art.views ?? 0).toLocaleString()}
                  </span>
                </div>
              ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-lg p-5">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-3">
            <h2 className="font-serif text-lg font-bold text-stone-950">
              Views by Category
            </h2>
            <span className="text-xs text-stone-500">Published</span>
          </div>
          <div className="space-y-2.5">
            {Object.entries(
              articles
                .filter((a) => a.status === "published")
                .reduce<Record<string, { count: number; views: number }>>(
                  (acc, a) => {
                    const prev = acc[a.category] || { count: 0, views: 0 };
                    acc[a.category] = {
                      count: prev.count + 1,
                      views: prev.views + (a.views ?? 0),
                    };
                    return acc;
                  },
                  {}
                )
            )
              .sort((a, b) => b[1].views - a[1].views)
              .map(([cat, data]) => (
                <div
                  key={cat}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="capitalize font-semibold text-stone-800">
                    {cat}{" "}
                    <span className="font-normal text-stone-400">
                      ({data.count} posts)
                    </span>
                  </span>
                  <span className="font-bold text-stone-900">
                    {data.views.toLocaleString()} views
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Publishing Time & Hourly Schedule Section */}
      <div className="bg-white border border-stone-200 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-red-700" />
            <h2 className="font-serif text-lg font-bold text-stone-950">
              Publishing Time &amp; Hourly Schedule (IST)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
              Auto-Post: Every Hour (:00)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-stone-100 border border-stone-200 text-stone-800 font-semibold">
              Next Auto-Post: {getNextHourlyIst()}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {articles
            .filter((a) => a.status === "published")
            .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""))
            .slice(0, 4)
            .map((art) => (
              <Link
                key={art.id}
                href={`/admin/editor/${art.id}`}
                className="p-2.5 rounded-lg border border-stone-200 bg-stone-50/70 hover:bg-stone-100 transition-colors block"
              >
                <div className="text-[11px] font-bold text-red-700">
                  {formatPostTimeIst(art.publishedAt)}
                </div>
                <div className="text-xs font-semibold text-stone-900 line-clamp-1 mt-0.5">
                  {art.title}
                </div>
                <div className="text-[10px] text-stone-500 capitalize mt-0.5">
                  {art.category} · {art.authorName}
                </div>
              </Link>
            ))}
        </div>
      </div>

      {/* Filter Tabs + Sort by Views */}
      <div className="bg-white border border-stone-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3 bg-stone-50">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "draft", label: `Drafts Review Queue (${stats.drafts})` },
                { key: "published", label: `Published (${stats.published})` },
                { key: "scheduled", label: `Scheduled (${stats.scheduled})` },
                { key: "all", label: `All Posts (${articles.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === tab.key
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:bg-stone-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSortByViews((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              sortByViews
                ? "bg-red-700 text-white border-red-700"
                : "bg-white text-stone-700 border-stone-300 hover:bg-stone-100"
            }`}
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {sortByViews ? "Sorted: Most Viewed" : "Sort by Views"}
          </button>
        </div>

        {/* Articles Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs uppercase tracking-wider text-stone-500 bg-stone-50/50">
                <th className="py-3 px-5 font-semibold">Headline</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Author</th>
                <th className="py-3 px-4 font-semibold">Views</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Post Time (IST)</th>
                <th className="py-3 px-5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 text-center text-stone-500 text-sm"
                  >
                    No articles in this queue.
                  </td>
                </tr>
              ) : (
                filtered.map((article) => (
                  <tr
                    key={article.id}
                    className="hover:bg-stone-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-5 max-w-md">
                      <Link
                        href={`/admin/editor/${article.id}`}
                        className="font-semibold text-stone-900 hover:text-red-700 line-clamp-1"
                      >
                        {article.title}
                      </Link>
                      <div className="flex items-center gap-2 mt-1 text-xs text-stone-500">
                        {article.aiGenerated && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium text-[10px]">
                            <Bot className="w-3 h-3" />
                            AI Draft
                          </span>
                        )}
                        <span className="truncate">/{article.slug}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 capitalize text-stone-700">
                      {article.category}
                    </td>
                    <td className="py-3.5 px-4 text-stone-700">
                      {article.authorName}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-stone-800 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5 text-stone-400" />
                        {(article.views ?? 0).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          article.status === "published"
                            ? "bg-emerald-100 text-emerald-800"
                            : article.status === "draft"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {article.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-stone-600 whitespace-nowrap">
                      {article.status === "scheduled" && article.scheduledFor ? (
                        <div>
                          <div className="font-semibold text-blue-700">Scheduled</div>
                          <div>{formatPostTimeIst(article.scheduledFor)}</div>
                        </div>
                      ) : article.status === "published" ? (
                        <div>
                          <div className="font-semibold text-emerald-700">Posted</div>
                          <div>{formatPostTimeIst(article.publishedAt)}</div>
                        </div>
                      ) : (
                        <div>
                          <div className="font-semibold text-amber-700">Queued</div>
                          <div>{formatPostTimeIst(article.createdAt)}</div>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                      <Link
                        href={`/admin/editor/${article.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </Link>
                      {article.status !== "published" && (
                        <button
                          onClick={() => handlePublishNow(article.id)}
                          disabled={busyId === article.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Publish
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(article.id, article.title)}
                        disabled={busyId === article.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
