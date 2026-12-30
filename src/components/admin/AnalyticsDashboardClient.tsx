"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Layers,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import type { AnalyticsPayload, TimeSeriesPoint } from "@/lib/analytics";

interface AnalyticsDashboardClientProps {
  initialData: AnalyticsPayload;
}

type GrowthRange = "daily" | "weekly" | "monthly";

function formatPct(pct: number | null): { text: string; positive: boolean; neutral: boolean } {
  if (pct === null || pct === 0) {
    return { text: "0.0%", positive: true, neutral: true };
  }
  const sign = pct > 0 ? "+" : "";
  return {
    text: `${sign}${pct.toFixed(1)}%`,
    positive: pct > 0,
    neutral: false,
  };
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function AnalyticsDashboardClient({ initialData }: AnalyticsDashboardClientProps) {
  const [data, setData] = useState<AnalyticsPayload>(initialData);
  const [range, setRange] = useState<GrowthRange>("daily");
  const [liveEnabled, setLiveEnabled] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingGsc, setSyncingGsc] = useState(false);
  const [runningIndexAgent, setRunningIndexAgent] = useState(false);
  const [runningGrowthAgents, setRunningGrowthAgents] = useState(false);
  const [waPhone, setWaPhone] = useState(
    initialData.supervisorReport?.whatsappConfig?.phone || ""
  );
  const [waKey, setWaKey] = useState(
    initialData.supervisorReport?.whatsappConfig?.callmebotApiKey || ""
  );
  const [waEnabled, setWaEnabled] = useState(
    Boolean(initialData.supervisorReport?.whatsappConfig?.enabled)
  );
  const [savingWa, setSavingWa] = useState(false);
  const [selectedPublishDay, setSelectedPublishDay] = useState<string>(
    initialData.publishedByDay?.[0]?.date || ""
  );

  const refreshData = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/analytics", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AnalyticsPayload;
        setData(json);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleSyncGsc = useCallback(async () => {
    setSyncingGsc(true);
    try {
      const res = await fetch("/api/admin/gsc-sync", { method: "POST" });
      if (res.ok) {
        const json = (await res.json()) as { snapshot?: AnalyticsPayload["gscSitemaps"] };
        if (json.snapshot) {
          setData((prev) => ({ ...prev, gscSitemaps: json.snapshot ?? prev.gscSitemaps }));
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setSyncingGsc(false);
    }
  }, []);

  const handleRunIndexAgent = useCallback(async () => {
    setRunningIndexAgent(true);
    try {
      const res = await fetch("/api/admin/index-agent", { method: "POST" });
      if (res.ok) {
        const json = (await res.json()) as { report?: AnalyticsPayload["indexingReport"] };
        if (json.report) {
          setData((prev) => ({ ...prev, indexingReport: json.report ?? prev.indexingReport }));
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setRunningIndexAgent(false);
    }
  }, []);

  const handleRunGrowthAgents = useCallback(async () => {
    setRunningGrowthAgents(true);
    try {
      const res = await fetch("/api/admin/growth-agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run_all" }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          seoGrowth?: AnalyticsPayload["seoGrowthReport"];
          supervisor?: AnalyticsPayload["supervisorReport"];
        };
        setData((prev) => ({
          ...prev,
          seoGrowthReport: json.seoGrowth ?? prev.seoGrowthReport,
          supervisorReport: json.supervisor ?? prev.supervisorReport,
        }));
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setRunningGrowthAgents(false);
    }
  }, []);

  const handleSaveWhatsApp = useCallback(async () => {
    setSavingWa(true);
    try {
      const res = await fetch("/api/admin/growth-agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_whatsapp",
          enabled: waEnabled,
          phone: waPhone,
          callmebotApiKey: waKey,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          supervisor?: AnalyticsPayload["supervisorReport"];
        };
        if (json.supervisor) {
          setData((prev) => ({
            ...prev,
            supervisorReport: json.supervisor ?? prev.supervisorReport,
          }));
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setSavingWa(false);
    }
  }, [waEnabled, waPhone, waKey]);

  const handleSendWhatsAppNow = useCallback(async () => {
    setSavingWa(true);
    try {
      const res = await fetch("/api/admin/growth-agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_whatsapp_now" }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          supervisor?: AnalyticsPayload["supervisorReport"];
        };
        if (json.supervisor) {
          setData((prev) => ({
            ...prev,
            supervisorReport: json.supervisor ?? prev.supervisorReport,
          }));
        }
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setSavingWa(false);
    }
  }, []);

  useEffect(() => {
    if (!liveEnabled) return;
    const timer = setInterval(() => {
      refreshData();
    }, 10000);
    return () => clearInterval(timer);
  }, [liveEnabled, refreshData]);

  const activeSeries: TimeSeriesPoint[] =
    range === "daily"
      ? data.growth.dailySeries
      : range === "weekly"
      ? data.growth.weeklySeries
      : data.growth.monthlySeries;

  const maxSeriesViews = Math.max(1, ...activeSeries.map((p) => p.views));
  const maxMinuteViews = Math.max(1, ...data.realtime.perMinuteSeries.map((m) => m.views));

  const dayBadge = formatPct(data.growth.dailyGrowthPct);
  const weekBadge = formatPct(data.growth.weeklyGrowthPct);
  const monthBadge = formatPct(data.growth.monthlyGrowthPct);

  const totalDeviceViews = Math.max(
    1,
    data.breakdowns.byDevice.reduce((acc, d) => acc + d.views, 0)
  );
  const totalReferrerViews = Math.max(
    1,
    data.breakdowns.byReferrer.reduce((acc, r) => acc + r.views, 0)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-serif text-2xl font-bold text-stone-900">
              Analytics &amp; Live Growth
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              <span
                className={`w-2 h-2 rounded-full ${
                  liveEnabled ? "bg-emerald-500 animate-pulse" : "bg-stone-400"
                }`}
              />
              {liveEnabled ? "LIVE (10s)" : "PAUSED"}
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-1">
            Real-time reader pulse, Day / Week / Month growth, traffic sources, categories, authors, and top articles.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setLiveEnabled((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            {liveEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {liveEnabled ? "Pause Live" : "Resume Live"}
          </button>
          <button
            onClick={refreshData}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh Now
          </button>
        </div>
      </div>

      {/* Live Realtime Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#14181c] text-white rounded-xl p-5 border border-stone-800 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold tracking-wide uppercase text-stone-200">
                Realtime Views (Last 30 Minutes)
              </h2>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <div>
                <span className="text-stone-400">5m:</span>{" "}
                <span className="font-bold text-emerald-400">{data.realtime.viewsLast5Min}</span>
              </div>
              <div>
                <span className="text-stone-400">30m:</span>{" "}
                <span className="font-bold text-white">{data.realtime.viewsLast30Min}</span>
              </div>
              <div>
                <span className="text-stone-400">60m:</span>{" "}
                <span className="font-bold text-stone-200">{data.realtime.viewsLast60Min}</span>
              </div>
            </div>
          </div>

          <div className="h-32 flex items-end gap-1 pt-2">
            {data.realtime.perMinuteSeries.map((pt) => {
              const heightPct = Math.max(4, Math.round((pt.views / maxMinuteViews) * 100));
              return (
                <div
                  key={pt.minute}
                  className="flex-1 flex flex-col items-center justify-end h-full group relative"
                >
                  <div
                    style={{ height: `${pt.views > 0 ? heightPct : 4}%` }}
                    className={`w-full rounded-t transition-all ${
                      pt.views > 0
                        ? "bg-emerald-400 group-hover:bg-emerald-300"
                        : "bg-stone-800"
                    }`}
                  />
                  <div className="hidden group-hover:block absolute -top-7 bg-stone-950 text-white text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap border border-stone-700 z-10">
                    {pt.minute} UTC: {pt.views} views
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-stone-500 mt-2">
            <span>30m ago</span>
            <span>15m ago</span>
            <span>Now (UTC)</span>
          </div>
        </div>

        {/* Live Reader Activity Feed */}
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-red-600" />
              Live Reader Feed
            </h2>
            <span className="text-[11px] text-stone-400">Latest 20</span>
          </div>
          {data.realtime.recentEvents.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-stone-400 text-center py-8">
              Waiting for live page views. Every new article visit appears here within 10s.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
              {data.realtime.recentEvents.map((ev, idx) => (
                <div
                  key={`${ev.slug}-${ev.viewedAt}-${idx}`}
                  className="text-xs border-b border-stone-100 pb-2 last:border-0"
                >
                  <div className="font-medium text-stone-900 line-clamp-1">
                    {ev.title}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-stone-500 mt-0.5">
                    <span>
                      {ev.city && ev.city !== "Unknown" ? `${ev.city}, ` : ""}
                      {ev.country} · {ev.device} · {ev.referrer}
                    </span>
                    <span className="text-emerald-700 font-medium">
                      {formatRelativeTime(ev.viewedAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Day / Weekly / Monthly Growth KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Daily Growth */}
        <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>Today&apos;s Views (Day)</span>
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-bold ${
                dayBadge.neutral
                  ? "bg-stone-100 text-stone-600"
                  : dayBadge.positive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {!dayBadge.neutral &&
                (dayBadge.positive ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                ))}
              {dayBadge.text}
            </span>
          </div>
          <div className="text-2xl font-bold text-stone-900 mt-2">
            {data.growth.todayViews.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-400 mt-1">
            Yesterday: {data.growth.yesterdayViews.toLocaleString()} views
          </div>
        </div>

        {/* Weekly Growth */}
        <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>Last 7 Days (Weekly)</span>
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-bold ${
                weekBadge.neutral
                  ? "bg-stone-100 text-stone-600"
                  : weekBadge.positive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {!weekBadge.neutral &&
                (weekBadge.positive ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                ))}
              {weekBadge.text}
            </span>
          </div>
          <div className="text-2xl font-bold text-stone-900 mt-2">
            {data.growth.last7DaysViews.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-400 mt-1">
            Prev 7 days: {data.growth.prev7DaysViews.toLocaleString()} views
          </div>
        </div>

        {/* Monthly Growth */}
        <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>Last 30 Days (Monthly)</span>
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-bold ${
                monthBadge.neutral
                  ? "bg-stone-100 text-stone-600"
                  : monthBadge.positive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {!monthBadge.neutral &&
                (monthBadge.positive ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                ))}
              {monthBadge.text}
            </span>
          </div>
          <div className="text-2xl font-bold text-stone-900 mt-2">
            {data.growth.last30DaysViews.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-400 mt-1">
            Prev 30 days: {data.growth.prev30DaysViews.toLocaleString()} views
          </div>
        </div>

        {/* All-Time Views & Content */}
        <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>All-Time Article Views</span>
            <Eye className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-stone-900 mt-2">
            {data.summary.totalAllTimeViews.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-400 mt-1">
            Avg {data.summary.avgViewsPerArticle} views/article ·{" "}
            {data.summary.totalPublishedArticles} live
          </div>
        </div>
      </div>

      {/* Revenue Target Tracker: Month 1 ($200) -> Month 2 ($500) */}
      <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Target className="w-4 h-4 text-red-600" />
              AdSense Revenue Roadmap: Month 1 ($200) → Month 2 ($500)
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Balanced Hybrid (~$4.50 blended RPM): 65% Tier-1 High-CPM (US/UK AI, Markets) + 35% High-Volume Viral (Sports, Entertainment, India). Est. 30d:{" "}
              <span className="font-bold text-stone-900">
                ${((data.growth.last30DaysViews / 1000) * 4.5).toFixed(2)}
              </span>{" "}
              ({data.growth.last30DaysViews.toLocaleString()} views / 30d)
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
            Active Goal: Month 1 — $200 (Balanced)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Month 1: $200 */}
          <div className="p-4 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-900">
                Month 1 Target: $200 (~45,000 balanced views)
              </span>
              <span className="font-semibold text-emerald-700">
                {Math.min(100, Math.round((data.growth.last30DaysViews / 45000) * 100))}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all"
                style={{
                  width: `${Math.max(
                    2,
                    Math.min(100, Math.round((data.growth.last30DaysViews / 45000) * 100))
                  )}%`,
                }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-stone-500">
              <span>Pace needed: ~1,500 views/day</span>
              <span>Today: {data.growth.todayViews.toLocaleString()} views</span>
            </div>
          </div>

          {/* Month 2: $500 */}
          <div className="p-4 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-900">
                Month 2 Target: $500 (~112,000 balanced views)
              </span>
              <span className="font-semibold text-blue-700">
                {Math.min(100, Math.round((data.growth.last30DaysViews / 112000) * 100))}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all"
                style={{
                  width: `${Math.max(
                    2,
                    Math.min(100, Math.round((data.growth.last30DaysViews / 112000) * 100))
                  )}%`,
                }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-stone-500">
              <span>Pace needed: ~3,750 views/day</span>
              <span>30 articles/day + 5 Web Stories/day</span>
            </div>
          </div>
        </div>

        {/* 4-Week Action Plan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1 text-[11px]">
          <div className="p-2.5 rounded-lg border border-stone-200 bg-white">
            <div className="font-bold text-stone-900 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Week 1 (Days 1–7)
            </div>
            <p className="text-stone-600 mt-1">
              10 posts/day mixing US/UK AI &amp; Markets (high CPM) + Sports &amp; Viral Trends (high views). Goal: 350–500/day.
            </p>
          </div>
          <div className="p-2.5 rounded-lg border border-stone-200 bg-white">
            <div className="font-bold text-stone-900">Week 2 (Days 8–14)</div>
            <p className="text-stone-600 mt-1">
              Ramp to 20/day on Day 11. Balance US/UK Fintech &amp; Chips with Cricket, Entertainment &amp; Web Stories. Goal: 900–1,300/day.
            </p>
          </div>
          <div className="p-2.5 rounded-lg border border-stone-200 bg-white">
            <div className="font-bold text-stone-900">Week 3 (Days 15–21)</div>
            <p className="text-stone-600 mt-1">
              Run 48h GA4+GSC optimizer; share viral Sports/Tech stories on WhatsApp/X &amp; US/UK peaks. Goal: 1,500–2,200/day.
            </p>
          </div>
          <div className="p-2.5 rounded-lg border border-stone-200 bg-white">
            <div className="font-bold text-stone-900">Week 4 &amp; Month 2</div>
            <p className="text-stone-600 mt-1">
              Scale to 30/day on Day 26 (2,000+/day → $200 M1). Add SaaS/Fintech affiliates + Discover scale → 3,750+/day ($500 M2).
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Daily / Weekly / Monthly Growth Chart */}
      <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-red-600" />
              Traffic &amp; Publishing Growth
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Hover any bar to see exact views and articles published.
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-stone-100 p-1 text-xs font-semibold">
            {(
              [
                { id: "daily", label: "Daily (30d)" },
                { id: "weekly", label: "Weekly (12w)" },
                { id: "monthly", label: "Monthly (6m)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setRange(tab.id)}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  range === tab.id
                    ? "bg-white text-stone-900 shadow-sm"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-52 flex items-end gap-1.5 pt-4 border-b border-stone-200 pb-2">
          {activeSeries.map((pt) => {
            const pct = Math.max(3, Math.round((pt.views / maxSeriesViews) * 100));
            return (
              <div
                key={pt.key}
                className="flex-1 flex flex-col items-center justify-end h-full group relative"
              >
                <div
                  style={{ height: `${pt.views > 0 ? pct : 3}%` }}
                  className={`w-full rounded-t transition-all ${
                    pt.views > 0
                      ? "bg-red-600 group-hover:bg-red-500"
                      : "bg-stone-200"
                  }`}
                />
                <div className="hidden group-hover:block absolute -top-11 bg-stone-900 text-white text-[10px] px-2 py-1 rounded shadow whitespace-nowrap z-20">
                  <div className="font-bold">{pt.label}</div>
                  <div>
                    {pt.views} views · {pt.articlesPublished} posts
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between text-[10px] text-stone-400 mt-2">
          <span>{activeSeries[0]?.label}</span>
          <span>{activeSeries[Math.floor(activeSeries.length / 2)]?.label}</span>
          <span>{activeSeries[activeSeries.length - 1]?.label}</span>
        </div>
      </div>

      {/* Category, Traffic Sources, Devices & Countries */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Category Performance */}
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2 mb-4">
            <Layers className="w-4 h-4 text-red-600" />
            Category Performance
          </h2>
          <div className="space-y-3">
            {data.breakdowns.byCategory.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold capitalize text-stone-800">
                    {cat.category}
                  </span>
                  <span className="text-stone-500">
                    {cat.views.toLocaleString()} views · {cat.articles} posts
                  </span>
                </div>
                <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-600 rounded-full"
                    style={{ width: `${Math.max(4, cat.sharePct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Traffic Sources */}
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-red-600" />
            Traffic Sources (60d)
          </h2>
          {data.breakdowns.byReferrer.length === 0 ? (
            <p className="text-xs text-stone-400 py-6 text-center">
              Traffic source breakdown populates as new visits are recorded.
            </p>
          ) : (
            <div className="space-y-3">
              {data.breakdowns.byReferrer.map((ref) => {
                const share = Math.round((ref.views / totalReferrerViews) * 100);
                return (
                  <div key={ref.source} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-stone-800">
                        {ref.source}
                      </span>
                      <span className="text-stone-500">
                        {ref.views.toLocaleString()} ({share}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-stone-800 rounded-full"
                        style={{ width: `${Math.max(4, share)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Devices & Countries */}
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-5">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2 mb-3">
              <Smartphone className="w-4 h-4 text-red-600" />
              Devices (60d)
            </h2>
            {data.breakdowns.byDevice.length === 0 ? (
              <p className="text-xs text-stone-400">No device events yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {data.breakdowns.byDevice.map((dev) => {
                  const pct = Math.round((dev.views / totalDeviceViews) * 100);
                  return (
                    <div
                      key={dev.device}
                      className="p-2.5 rounded-lg bg-stone-50 border border-stone-200 text-center"
                    >
                      <div className="text-xs font-semibold text-stone-700">
                        {dev.device}
                      </div>
                      <div className="text-base font-bold text-stone-900 mt-0.5">
                        {pct}%
                      </div>
                      <div className="text-[10px] text-stone-400">
                        {dev.views} views
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2 mb-2.5">
              <Globe className="w-4 h-4 text-red-600" />
              Top Countries (60d)
            </h2>
            {data.breakdowns.byCountry.length === 0 ? (
              <p className="text-xs text-stone-400">No country events yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {data.breakdowns.byCountry.map((c) => (
                  <span
                    key={c.country}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-100 text-xs font-medium text-stone-800"
                  >
                    <span className="font-bold">{c.country}</span>
                    <span className="text-stone-500">{c.views}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Audience Geography: Top Countries & Top Cities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Countries */}
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-red-600" />
              Views by Country (Last 60 Days)
            </h2>
            <span className="text-[11px] text-stone-400">
              {data.breakdowns.byCountry.length} countries
            </span>
          </div>
          {data.breakdowns.byCountry.length === 0 ? (
            <p className="text-xs text-stone-400 py-6 text-center">
              Country breakdown populates as new visits are recorded.
            </p>
          ) : (
            <div className="space-y-3">
              {data.breakdowns.byCountry.map((c) => (
                <div key={c.country} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-800">
                      {c.country}
                    </span>
                    <span className="text-stone-500">
                      {c.views.toLocaleString()} views ({c.sharePct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${Math.max(4, c.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Cities */}
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-red-600" />
              Views by City (Last 60 Days)
            </h2>
            <span className="text-[11px] text-stone-400">
              {data.breakdowns.byCity.length} cities
            </span>
          </div>
          {data.breakdowns.byCity.length === 0 ? (
            <p className="text-xs text-stone-400 py-6 text-center">
              City breakdown populates automatically via Cloudflare Edge geolocation.
            </p>
          ) : (
            <div className="space-y-3">
              {data.breakdowns.byCity.map((c) => (
                <div key={`${c.city}-${c.country}`} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-800">
                      {c.city}{" "}
                      <span className="text-[10px] font-mono text-stone-400 ml-1">
                        {c.country}
                      </span>
                    </span>
                    <span className="text-stone-500">
                      {c.views.toLocaleString()} views ({c.sharePct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.max(4, c.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Performing Articles & Author Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
          <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2 mb-4">
            <FileText className="w-4 h-4 text-red-600" />
            Top Performing Articles
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-stone-400 border-b border-stone-200">
                  <th className="pb-2 font-semibold">Headline</th>
                  <th className="pb-2 font-semibold">Category</th>
                  <th className="pb-2 font-semibold">Author</th>
                  <th className="pb-2 font-semibold text-right">Views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.topArticles.map((art) => (
                  <tr key={art.id} className="hover:bg-stone-50">
                    <td className="py-2.5 pr-3">
                      <Link
                        href={`/article/${art.slug}`}
                        target="_blank"
                        className="font-medium text-stone-900 hover:text-red-700 inline-flex items-center gap-1"
                      >
                        <span className="line-clamp-1">{art.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0 text-stone-400" />
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 capitalize text-stone-600">
                      {art.category}
                    </td>
                    <td className="py-2.5 pr-3 text-stone-600">
                      {art.authorName}
                    </td>
                    <td className="py-2.5 text-right font-bold text-stone-900">
                      {art.views.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Authors & Monetization */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-500" />
                Top Authors &amp; Revenue Targets
              </h2>
              <span className="text-[11px] font-semibold text-stone-500">
                Goal: $20/author
              </span>
            </div>

            {/* Top 1, 2, 3 Podium */}
            {data.breakdowns.byAuthor.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mb-4">
                {data.breakdowns.byAuthor.slice(0, 3).map((top, i) => {
                  const badgeColors = [
                    "bg-amber-50 border-amber-300 text-amber-900",
                    "bg-stone-100 border-stone-300 text-stone-800",
                    "bg-orange-50 border-orange-200 text-orange-900",
                  ];
                  const labels = ["Top 1", "Top 2", "Top 3"];
                  return (
                    <div
                      key={top.authorSlug}
                      className={`p-2 rounded-lg border text-center ${badgeColors[i]}`}
                    >
                      <div className="text-[10px] font-extrabold uppercase tracking-wider">
                        {labels[i]}
                      </div>
                      <div className="text-[11px] font-bold truncate mt-0.5">
                        {top.authorName.split(" ")[0]}
                      </div>
                      <div className="text-xs font-extrabold mt-0.5">
                        ${top.estimatedRevenueUsd.toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-3">
              {data.breakdowns.byAuthor.slice(0, 10).map((auth) => (
                <div
                  key={auth.authorSlug}
                  className="text-xs border-b border-stone-100 pb-2.5 last:border-0 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 ${
                          auth.rank === 1
                            ? "bg-amber-400 text-stone-950"
                            : auth.rank === 2
                            ? "bg-stone-300 text-stone-900"
                            : auth.rank === 3
                            ? "bg-orange-300 text-stone-950"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {auth.rank}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={`/author/${auth.authorSlug}`}
                          target="_blank"
                          className="font-semibold text-stone-900 hover:text-red-700 truncate block"
                        >
                          {auth.authorName}
                        </Link>
                        <div className="text-[10px] text-stone-400">
                          {auth.articles} posts · {auth.views.toLocaleString()} views
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-emerald-700">
                        ${auth.estimatedRevenueUsd.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-stone-400">
                        / ${auth.monthlyTargetUsd}
                      </div>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        auth.rank <= 3 ? "bg-amber-500" : "bg-stone-700"
                      }`}
                      style={{ width: `${Math.max(4, auth.targetProgressPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-red-600" />
              Content &amp; Monetization Stack
            </h2>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Web Stories</span>
                <span className="font-bold text-stone-900">
                  {data.summary.totalWebStories} ({data.summary.totalWebStoryViews} views)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Draft Queue</span>
                <span className="font-bold text-stone-900">
                  {data.summary.totalDrafts} pending
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">GA4 Property</span>
                <span className="font-mono font-semibold text-emerald-700">
                  {data.summary.ga4PropertyId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Google Tag</span>
                <span className="font-mono font-semibold text-emerald-700">
                  {data.summary.gtmId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">AdSense</span>
                <span className="font-mono font-semibold text-emerald-700">
                  {data.summary.adsenseClientId}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Published Posts Per Day (Click Day to View List) */}
      <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-red-600" />
              Published Posts Per Day (Click a Day to View List)
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Total {data.summary.totalPublishedArticles} published posts across{" "}
              {data.publishedByDay?.length || 0} day(s) in IST.
            </p>
          </div>
        </div>

        {!data.publishedByDay || data.publishedByDay.length === 0 ? (
          <p className="text-xs text-stone-400">No published posts yet.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {data.publishedByDay.map((day) => {
                const isSelected = day.date === selectedPublishDay;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedPublishDay(day.date)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                        : "bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100"
                    }`}
                  >
                    <span>{day.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isSelected
                          ? "bg-red-600 text-white"
                          : "bg-stone-200 text-stone-700"
                      }`}
                    >
                      {day.count} posts
                    </span>
                  </button>
                );
              })}
            </div>

            {(() => {
              const activeDay =
                data.publishedByDay.find((d) => d.date === selectedPublishDay) ||
                data.publishedByDay[0];
              if (!activeDay) return null;
              return (
                <div className="border border-stone-200 rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-xs font-bold text-stone-800">
                    <span>
                      {activeDay.label} — {activeDay.count} Published Article(s)
                    </span>
                  </div>
                  <div className="divide-y divide-stone-100 max-h-80 overflow-y-auto">
                    {activeDay.articles.map((art) => {
                      const timeStr = new Date(art.publishedAt).toLocaleTimeString(
                        "en-IN",
                        {
                          timeZone: "Asia/Kolkata",
                          hour: "numeric",
                          minute: "2-digit",
                          hour12: true,
                        }
                      );
                      return (
                        <div
                          key={art.id}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-stone-50"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/article/${art.slug}`}
                              target="_blank"
                              className="font-semibold text-stone-900 hover:text-red-700 line-clamp-1"
                            >
                              {art.title}
                            </Link>
                            <div className="text-[11px] text-stone-500 mt-0.5 capitalize">
                              {timeStr} IST · {art.category} · {art.authorName}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-bold text-stone-700">
                              {art.views.toLocaleString()} views
                            </span>
                            <Link
                              href={`/admin/editor/${art.id}`}
                              className="px-2 py-1 rounded border border-stone-300 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                            >
                              Edit
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* Google Search Console Sitemap Automation */}
      <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-red-600" />
              Google Search Console Sitemap Automation (Every 24 Hours)
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Dynamic sitemaps update instantly on publish; Cloudflare Cron syncs GSC every 24h.
              {data.gscSitemaps?.lastCheckedAt && (
                <span className="ml-1 text-stone-600 font-medium">
                  Last checked: {formatRelativeTime(data.gscSitemaps.lastCheckedAt)}
                </span>
              )}
            </p>
          </div>

          <button
            onClick={handleSyncGsc}
            disabled={syncingGsc}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingGsc ? "animate-spin" : ""}`} />
            {syncingGsc ? "Syncing GSC..." : "Sync Sitemaps Now"}
          </button>
        </div>

        {data.gscSitemaps ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.gscSitemaps.sitemaps.map((sm) => {
                const webStats = sm.contents?.find((c) => c.type === "web");
                const newsStats = sm.contents?.find((c) => c.type === "news");
                return (
                  <div
                    key={sm.path}
                    className="p-3.5 rounded-lg bg-stone-50 border border-stone-200 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={sm.path}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono font-bold text-stone-900 hover:text-red-700 truncate"
                      >
                        {sm.path.replace("https://globalpulsedaily.co.in", "")}
                      </a>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          Number(sm.errors || 0) === 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {Number(sm.errors || 0) === 0 ? "Healthy (0 errors)" : `${sm.errors} errors`}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-stone-600">
                      {webStats && (
                        <span>
                          Web: <strong>{webStats.submitted || 0}</strong> submitted ·{" "}
                          <strong>{webStats.indexed || 0}</strong> indexed
                        </span>
                      )}
                      {newsStats && (
                        <span>
                          News: <strong>{newsStats.submitted || 0}</strong> submitted
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-400">
                      Last downloaded:{" "}
                      {sm.lastDownloaded ? formatRelativeTime(sm.lastDownloaded) : "Pending"}
                    </div>
                  </div>
                );
              })}
            </div>

            {data.gscSitemaps.permissionLevel === "restricted" && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                <strong>Note (Auto-Resubmit Permission):</strong> Currently GSC API is{" "}
                <strong>Read-Only (Restricted)</strong> — live status is tracked every 24h, and your{" "}
                <code>/sitemap.xml</code> &amp; <code>/news-sitemap.xml</code> update automatically on
                every post. To also enable automated <code>PUT</code> resubmission from Cloudflare Cron,
                upgrade{" "}
                <code className="font-mono">{data.gscSitemaps.serviceAccountEmail}</code> from{" "}
                <strong>Restricted → Full</strong> in GSC → Settings → Users and permissions.
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-stone-400">
            Click &quot;Sync Sitemaps Now&quot; to fetch live Google Search Console sitemap status.
          </p>
        )}
      </div>

      {/* Agent 5: Google Index Checker & Auto-Submitter */}
      <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-red-600" />
              Agent 5: Google Index Checker &amp; Auto-Submitter (Articles + Web Stories)
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Runs automatically every hour to inspect Articles &amp; Web Stories and submit any unindexed URLs to Google.
            </p>
          </div>
          <button
            onClick={handleRunIndexAgent}
            disabled={runningIndexAgent}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningIndexAgent ? "animate-spin" : ""}`} />
            {runningIndexAgent ? "Checking & Indexing..." : "Check & Index URLs Now"}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <div className="text-emerald-700 font-semibold">Indexed</div>
            <div className="text-xl font-bold text-emerald-900 mt-0.5">
              {data.indexingReport?.indexedCount ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
            <div className="text-blue-700 font-semibold">Submitted for Indexing</div>
            <div className="text-xl font-bold text-blue-900 mt-0.5">
              {data.indexingReport?.submittedCount ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
            <div className="text-amber-700 font-semibold">Not Indexed</div>
            <div className="text-xl font-bold text-amber-900 mt-0.5">
              {data.indexingReport?.notIndexedCount ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
            <div className="text-stone-600 font-semibold">Needs Owner Perm</div>
            <div className="text-xl font-bold text-stone-900 mt-0.5">
              {data.indexingReport?.permissionNeededCount ?? 0}
            </div>
          </div>
        </div>

        {(data.indexingReport?.permissionNeededCount ?? 0) > 0 && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
            <strong>Action Needed for Full Auto-Indexing:</strong> Add{" "}
            <code className="font-mono">
              {data.indexingReport.serviceAccountEmail ||
                "firebase-adminsdk-fbsvc@global-pulse-a5a0e.iam.gserviceaccount.com"}
            </code>{" "}
            as <strong>Owner</strong> in Google Search Console (Settings → Users and permissions) and
            enable the <strong>Web Search Indexing API</strong> (`indexing.googleapis.com`) in Google Cloud.
          </div>
        )}

        {data.indexingReport?.records && data.indexingReport.records.length > 0 ? (
          <div className="overflow-x-auto max-h-72 overflow-y-auto border border-stone-200 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-stone-50 sticky top-0">
                <tr className="text-left text-stone-500 border-b border-stone-200">
                  <th className="py-2 px-3 font-semibold">Type</th>
                  <th className="py-2 px-3 font-semibold">URL / Title</th>
                  <th className="py-2 px-3 font-semibold">Status</th>
                  <th className="py-2 px-3 font-semibold">Coverage</th>
                  <th className="py-2 px-3 font-semibold text-right">Checked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.indexingReport.records.slice(0, 30).map((rec) => (
                  <tr key={rec.url} className="hover:bg-stone-50">
                    <td className="py-2 px-3 capitalize font-medium text-stone-600 whitespace-nowrap">
                      {rec.type}
                    </td>
                    <td className="py-2 px-3 max-w-xs">
                      <a
                        href={rec.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-stone-900 hover:text-red-700 line-clamp-1"
                      >
                        {rec.title}
                      </a>
                      <div className="text-[10px] text-stone-400 truncate">{rec.url}</div>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          rec.status === "indexed"
                            ? "bg-emerald-100 text-emerald-800"
                            : rec.status === "submitted"
                            ? "bg-blue-100 text-blue-800"
                            : rec.status === "permission_needed"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {rec.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-[11px] text-stone-600 max-w-xs truncate">
                      {rec.coverageState}
                    </td>
                    <td className="py-2 px-3 text-right text-[11px] text-stone-500 whitespace-nowrap">
                      {formatRelativeTime(rec.lastCheckedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-stone-400">
            Click &quot;Check &amp; Index URLs Now&quot; to inspect your Articles &amp; Web Stories.
          </p>
        )}
      </div>

      {/* Agent 6 (SEO Growth & Views Booster) & Agent 7 (Supervisor + WhatsApp Alerts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Agent 6: SEO Growth & Views Booster */}
        <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                Agent 6: SEO Growth &amp; Views Booster
              </h2>
              <p className="text-xs text-stone-500">
                Continuously upgrades published articles&apos; meta titles, descriptions, focus keywords &amp; internal links every hour.
              </p>
            </div>
            <button
              onClick={handleRunGrowthAgents}
              disabled={runningGrowthAgents}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningGrowthAgents ? "animate-spin" : ""}`} />
              {runningGrowthAgents ? "Running..." : "Run SEO Boost & Watchdog"}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
              <div className="text-[11px] text-stone-500">Total Boosted</div>
              <div className="text-lg font-bold text-stone-900">
                {data.seoGrowthReport?.totalBoostedAllTime ?? 0}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-700">Last Run</div>
              <div className="text-lg font-bold text-emerald-700">
                +{data.seoGrowthReport?.lastRunCount ?? 0}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
              <div className="text-[11px] text-stone-500">Updated</div>
              <div className="text-xs font-semibold text-stone-700 mt-1">
                {data.seoGrowthReport?.lastRunAt
                  ? formatRelativeTime(data.seoGrowthReport.lastRunAt)
                  : "Pending"}
              </div>
            </div>
          </div>

          {data.seoGrowthReport?.recentBoosts && data.seoGrowthReport.recentBoosts.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data.seoGrowthReport.recentBoosts.slice(0, 8).map((item) => (
                <div
                  key={`${item.id}-${item.boostedAt}`}
                  className="p-2.5 rounded-lg border border-stone-200 bg-stone-50/70 text-xs space-y-1"
                >
                  <div className="font-semibold text-stone-900 line-clamp-1">{item.metaTitle || item.title}</div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
                    <span>
                      Keyword: <strong className="text-stone-700">{item.focusKeyword || "—"}</strong>
                    </span>
                    <span>
                      {item.internalLinksCount} internal links • {formatRelativeTime(item.boostedAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-400">
              No SEO boosts recorded yet. Click &quot;Run SEO Boost &amp; Watchdog&quot; to optimize 3 articles now.
            </p>
          )}
        </div>

        {/* Agent 7: Supervisor & WhatsApp Alerts */}
        <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                Agent 7: Supervisor &amp; WhatsApp Alerts
              </h2>
              <p className="text-xs text-stone-500">
                Monitors all 6 subsystems 24/7 and sends digests to WhatsApp (every 6h or immediately on errors).
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                (data.supervisorReport?.healthScore ?? 0) >= 85
                  ? "bg-emerald-100 text-emerald-800"
                  : (data.supervisorReport?.healthScore ?? 0) >= 60
                  ? "bg-amber-100 text-amber-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              Health: {data.supervisorReport?.healthScore ?? 0}%
            </span>
          </div>

          <div className="space-y-1.5">
            {(data.supervisorReport?.checks ?? []).map((chk) => (
              <div
                key={chk.name}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-stone-50 border border-stone-200 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      chk.status === "ok"
                        ? "bg-emerald-500"
                        : chk.status === "warning"
                        ? "bg-amber-500"
                        : "bg-red-500"
                    }`}
                  />
                  <span className="font-semibold text-stone-800 truncate">{chk.name}</span>
                </div>
                <span className="text-[11px] text-stone-500 truncate max-w-[55%]">{chk.detail}</span>
              </div>
            ))}
          </div>

          {/* WhatsApp Auto-Update Settings */}
          <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp Auto-Updates (CallMeBot Free API)
              </span>
              {data.supervisorReport?.whatsappText && (
                <a
                  href={`https://wa.me/${waPhone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                    data.supervisorReport.whatsappText
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                >
                  1-Tap Open in WhatsApp
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                placeholder="Phone (e.g. 919876543210)"
                className="px-2.5 py-1.5 rounded border border-emerald-300 bg-white text-xs text-stone-900"
              />
              <input
                type="password"
                value={waKey}
                onChange={(e) => setWaKey(e.target.value)}
                placeholder="CallMeBot API Key"
                className="px-2.5 py-1.5 rounded border border-emerald-300 bg-white text-xs text-stone-900"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waEnabled}
                  onChange={(e) => setWaEnabled(e.target.checked)}
                  className="rounded border-emerald-400"
                />
                Enable automatic 6h &amp; error alerts
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSaveWhatsApp}
                  disabled={savingWa}
                  className="px-2.5 py-1 rounded bg-stone-900 text-white text-[11px] font-semibold hover:bg-stone-800 disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  onClick={handleSendWhatsAppNow}
                  disabled={savingWa}
                  className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold hover:bg-emerald-800 disabled:opacity-50"
                >
                  Send Test Alert
                </button>
              </div>
            </div>
            {data.supervisorReport?.whatsappConfig?.lastSendStatus && (
              <div className="text-[11px] text-emerald-800">
                Last WhatsApp status: <strong>{data.supervisorReport.whatsappConfig.lastSendStatus}</strong>
                {data.supervisorReport.whatsappConfig.lastSentAt
                  ? ` (${formatRelativeTime(data.supervisorReport.whatsappConfig.lastSentAt)})`
                  : ""}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
