"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { PipelineLiveStatus } from "@/lib/pipeline-status";
import type { GscSyncSnapshot } from "@/lib/gsc";
import type { IndexingAgentReport } from "@/lib/indexing-agent";
import type { SeoGrowthReport } from "@/lib/seo-growth-agent";
import type { SupervisorReport } from "@/lib/supervisor-agent";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  Database,
  DollarSign,
  ExternalLink,
  FileSearch,
  Globe,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Play,
  RefreshCw,
  Rss,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";

export interface WorkflowMetrics {
  enabledFeeds: number;
  hasIndiaFeeds: boolean;
  publishedTotal: number;
  draftsTotal: number;
  publishedToday: number;
  dailyArticleLimit: number;
  dayNumber: number;
  webStoriesToday: number;
  dailyWebStoryLimit: number;
  totalViews: number;
  hasAiKey: boolean;
}

export interface RecentPublishedItem {
  id: string;
  title: string;
  slug: string;
  category: string;
  authorName: string;
  publishedAt: string;
}

interface WorkflowNode {
  id: string;
  stage: number;
  title: string;
  subtitle: string;
  schedule: string;
  status: "active" | "needs_key" | "ready";
  badge: string;
  description: string;
  details: string[];
  linkHref?: string;
  linkLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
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

export function WorkflowCanvas({
  metrics,
  initialLiveStatus,
  initialGscSitemaps,
  initialIndexingReport,
  initialSeoGrowthReport,
  initialSupervisorReport,
  recentPublished = [],
}: {
  metrics: WorkflowMetrics;
  initialLiveStatus?: PipelineLiveStatus;
  initialGscSitemaps?: GscSyncSnapshot | null;
  initialIndexingReport?: IndexingAgentReport;
  initialSeoGrowthReport?: SeoGrowthReport;
  initialSupervisorReport?: SupervisorReport;
  recentPublished?: RecentPublishedItem[];
}) {
  const [selectedId, setSelectedId] = useState<string>("cron-trigger");
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<string>("");
  const [gscSitemaps, setGscSitemaps] = useState<GscSyncSnapshot | null>(
    initialGscSitemaps ?? null
  );
  const [indexingReport, setIndexingReport] = useState<IndexingAgentReport | undefined>(
    initialIndexingReport
  );
  const [seoGrowthReport, setSeoGrowthReport] = useState<SeoGrowthReport | undefined>(
    initialSeoGrowthReport
  );
  const [supervisorReport, setSupervisorReport] = useState<SupervisorReport | undefined>(
    initialSupervisorReport
  );
  const [syncingGsc, setSyncingGsc] = useState(false);
  const [runningIndexAgent, setRunningIndexAgent] = useState(false);
  const [runningGrowthAgents, setRunningGrowthAgents] = useState(false);
  const [waPhone, setWaPhone] = useState(
    initialSupervisorReport?.whatsappConfig?.phone || ""
  );
  const [waKey, setWaKey] = useState(
    initialSupervisorReport?.whatsappConfig?.callmebotApiKey || ""
  );
  const [waEnabled, setWaEnabled] = useState(
    Boolean(initialSupervisorReport?.whatsappConfig?.enabled)
  );
  const [savingWa, setSavingWa] = useState(false);

  const handleSyncGsc = useCallback(async () => {
    setSyncingGsc(true);
    try {
      const res = await fetch("/api/admin/gsc-sync", { method: "POST" });
      if (res.ok) {
        const json = (await res.json()) as { snapshot?: GscSyncSnapshot };
        if (json.snapshot) setGscSitemaps(json.snapshot);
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
        const json = (await res.json()) as { report?: IndexingAgentReport };
        if (json.report) setIndexingReport(json.report);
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
          seoGrowth?: SeoGrowthReport;
          supervisor?: SupervisorReport;
        };
        if (json.seoGrowth) setSeoGrowthReport(json.seoGrowth);
        if (json.supervisor) setSupervisorReport(json.supervisor);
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
        const json = (await res.json()) as { supervisor?: SupervisorReport };
        if (json.supervisor) setSupervisorReport(json.supervisor);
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
        const json = (await res.json()) as { supervisor?: SupervisorReport };
        if (json.supervisor) setSupervisorReport(json.supervisor);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setSavingWa(false);
    }
  }, []);

  const [liveStatus, setLiveStatus] = useState<PipelineLiveStatus>(
    initialLiveStatus ?? {
      state: "idle",
      stage: 0,
      nodeId: "cron-trigger",
      label: "Idle — Waiting for next hourly Cron (0 * * * *)",
      updatedAt: new Date().toISOString(),
    }
  );
  const [secondsToNext, setSecondsToNext] = useState<number>(() => {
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
    return Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  });

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const res = await fetch("/api/admin/workflow-status", { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          status?: PipelineLiveStatus;
          secondsToNextCron?: number;
        };
        if (json.status && active) setLiveStatus(json.status);
        if (typeof json.secondsToNextCron === "number" && active) {
          setSecondsToNext(json.secondsToNextCron);
        }
      } catch {
        // ignore
      }
    }
    const intervalMs = running || liveStatus.state === "running" ? 2000 : 15000;
    const pollTimer = setInterval(poll, intervalMs);
    const countdownTimer = setInterval(() => {
      setSecondsToNext((s) => (s > 0 ? s - 1 : 3600));
    }, 1000);
    return () => {
      active = false;
      clearInterval(pollTimer);
      clearInterval(countdownTimer);
    };
  }, [running, liveStatus.state]);

  const nodes: WorkflowNode[] = [
    // Stage 1
    {
      id: "cron-trigger",
      stage: 1,
      title: "Cloudflare Cron Trigger",
      subtitle: "Hourly Scheduler (0 * * * *)",
      schedule: "Every 1 hour",
      status: "active",
      badge: "Automated",
      description:
        "Runs natively inside Cloudflare Workers every hour at minute 0 with zero external server or GitHub Actions dependency.",
      details: [
        "Schedule: 0 * * * * (24 runs/day)",
        "Entrypoint: worker.ts -> scheduled()",
        "Direct binding to Cloudflare D1 (global-pulse-db)",
      ],
      icon: Clock,
    },
    {
      id: "agent-fetcher",
      stage: 1,
      title: "Agent 1: RSS News Fetcher",
      subtitle: `${metrics.enabledFeeds} active feed(s)`,
      schedule: "Every 1 hour",
      status: "active",
      badge: "Automated",
      description:
        "Fetches trending stories from configured Google News / RSS feeds, strips external publisher suffixes (- CNN, - BBC), and deduplicates via SHA-256 sourceHash.",
      details: [
        `Active feeds: ${metrics.enabledFeeds}`,
        "Filters out AdSense-unsafe / blocked keywords",
        "SHA-256 deduplication prevents duplicate articles",
      ],
      linkHref: "/admin/settings",
      linkLabel: "Manage RSS Feeds",
      icon: Rss,
    },
    {
      id: "image-resolver",
      stage: 1,
      title: "Smart Image Resolver",
      subtitle: "Original / Wikimedia Commons",
      schedule: "Per story",
      status: "active",
      badge: "Automated",
      description:
        "Resolves story-specific images in strict priority: RSS media / original og:image first, then exact Wikipedia Commons entity photos, then niche editorial fallbacks.",
      details: [
        "Priority 1: Original article/person photo",
        "Priority 2: Exact Wikimedia Commons lookup",
        "Priority 3: Niche editorial fallback",
      ],
      icon: ImageIcon,
    },
    // Stage 2
    {
      id: "agent-rewriter",
      stage: 2,
      title: "Agent 2: AI Rewriter & Authors",
      subtitle: "10 Niche Specialists",
      schedule: "Per new story",
      status: metrics.hasAiKey ? "active" : "needs_key",
      badge: metrics.hasAiKey ? "AI Active" : "Add AIza Key",
      description:
        "Rewrites each dispatch into 350–500 words of neutral, original prose with 3 ## subheadings and assigns it to 1 of 10 niche journalists.",
      details: [
        "10 dedicated authors across 7 categories",
        "Enforces 350–500 words & AdSense-safe tone",
        metrics.hasAiKey
          ? "AI API key detected on Worker"
          : "Add AIza... GEMINI_API_KEY in Cloudflare Worker Secrets for full AI rewrites",
      ],
      icon: Bot,
    },
    {
      id: "agent-seo",
      stage: 2,
      title: "Agent 3: SEO Optimizer",
      subtitle: "Meta, Slug, Tags, Links",
      schedule: "Per article",
      status: "active",
      badge: "Automated",
      description:
        "Generates SEO Meta Title (<=60 chars), Meta Description (<=160 chars), clean URL slug, tags, focus keyword, and 2–3 internal links.",
      details: [
        "Auto-links to existing published articles",
        "Generates NewsArticle + BreadcrumbList JSON-LD",
        "Dynamic Open Graph & Twitter Cards",
      ],
      icon: Sparkles,
    },
    {
      id: "pass-gate",
      stage: 2,
      title: "13-Point SEO & AdSense Gate",
      subtitle: `Day ${metrics.dayNumber}: ${metrics.publishedToday}/${metrics.dailyArticleLimit} today`,
      schedule: "Before publish",
      status: "active",
      badge: `${metrics.dailyArticleLimit}/day Cap`,
      description:
        "Blocks thin (<280 words), template, or unattributed articles. If a post fails, its exact failure reasons are sent back to Agent 2 (AI Rewriter) for up to 2 automatic rewrites + 2 queued draft repairs/hr.",
      details: [
        "13 mandatory SEO & AdSense checks",
        "Auto-Feedback Loop: Fail → Agent 2 AI Rewrite & Update",
        `Current ramp limit: ${metrics.dailyArticleLimit} articles/day`,
      ],
      icon: ShieldCheck,
    },
    // Stage 3
    {
      id: "d1-publish",
      stage: 3,
      title: "Cloudflare D1 Publisher",
      subtitle: `${metrics.publishedTotal} live · ${metrics.draftsTotal} drafts`,
      schedule: "Instant",
      status: "active",
      badge: "Live DB",
      description:
        "Stores articles in global-pulse-db (Cloudflare D1, 5M free reads/day) and immediately serves them on the homepage, category pages, and Breaking Top 10 ticker.",
      details: [
        `Published articles: ${metrics.publishedTotal}`,
        `Drafts queue: ${metrics.draftsTotal}`,
        "Auto-updates Breaking · Top 10 ticker",
      ],
      linkHref: "/admin",
      linkLabel: "Open Posts Queue",
      icon: Database,
    },
    {
      id: "web-stories",
      stage: 3,
      title: "Agent 4: Web Stories",
      subtitle: `${metrics.webStoriesToday}/${metrics.dailyWebStoryLimit} published today`,
      schedule: "Up to 5/day",
      status: "active",
      badge: "5/day Cap",
      description:
        "Converts top stories into swipeable 9:16 visual Web Stories at /web-stories with tap navigation and direct links to full articles.",
      details: [
        `Today's Web Stories: ${metrics.webStoriesToday}/${metrics.dailyWebStoryLimit}`,
        "Indexed automatically in /sitemap.xml",
        "Designed for mobile & Google Discover",
      ],
      linkHref: "/web-stories",
      linkLabel: "View Web Stories",
      icon: Layers,
    },
    {
      id: "seo-marketing",
      stage: 3,
      title: "Sitemaps, RSS & AdSense",
      subtitle: "ca-pub-1103646488342011",
      schedule: "Always Live",
      status: "active",
      badge: "Monetization",
      description:
        "Exposes /sitemap.xml, 48h /news-sitemap.xml, /rss.xml, /robots.txt, /ads.txt, AdSense <head> script, and WhatsApp/X/LinkedIn share buttons.",
      details: [
        "AdSense script + /ads.txt active on all pages",
        "Google News 48h sitemap + RSS 2.0 feed",
        "WhatsApp, X, LinkedIn share buttons on articles",
      ],
      linkHref: "/sitemap.xml",
      linkLabel: "Inspect Sitemap",
      icon: DollarSign,
    },
    // Stage 4
    {
      id: "agent-indexer",
      stage: 4,
      title: "Agent 5: Index Checker",
      subtitle: "Articles & Web Stories",
      schedule: "Every 1 hour",
      status: "active",
      badge: "Auto-Index",
      description:
        "Cross-checks every published article and Web Story via Google URL Inspection API; if not indexed, submits it for immediate indexing via Google Indexing API.",
      details: [
        "Checks both /article/* and /web-stories/*",
        "Auto-submits unindexed URLs via URL_UPDATED",
        "View live URL status table in /admin/analytics",
      ],
      linkHref: "/admin/analytics",
      linkLabel: "View Index Status",
      icon: FileSearch,
    },
    {
      id: "agent-seo-growth",
      stage: 4,
      title: "Agent 6: SEO Views Booster",
      subtitle: "Search + Discover",
      schedule: "Every 1 hour",
      status: "active",
      badge: "SEO Growth",
      description:
        "Continuously optimizes published articles with Gemini to refresh meta titles, descriptions, focus keywords, tags, and 2-3 same-category internal links.",
      details: [
        "Upgrades up to 3 published articles per hourly run",
        "Injects fresh internal links to boost crawl depth & views",
        "Tracks boosted articles in /admin/analytics",
      ],
      linkHref: "/admin/analytics",
      linkLabel: "View SEO Boosts",
      icon: TrendingUp,
    },
    {
      id: "agent-supervisor",
      stage: 4,
      title: "Agent 7: Supervisor & WhatsApp",
      subtitle: "24/7 Watchdog",
      schedule: "Every 1h (6h WhatsApp)",
      status: "active",
      badge: "WhatsApp Alerts",
      description:
        "Monitors all 6 pipeline subsystems (Cron, Gemini AI, SEO Gate, Agent 5 Indexing, Agent 6 SEO Growth, GSC Sitemaps), scores health 0-100%, and sends WhatsApp digests.",
      details: [
        "Computes 0-100% System Health Score every hour",
        "Sends automatic WhatsApp alerts via CallMeBot / Meta API",
        "Immediate alert on errors + 1-tap wa.me digest in dashboard",
      ],
      linkHref: "/admin/analytics",
      linkLabel: "View Health & Alerts",
      icon: ShieldCheck,
    },
    {
      id: "ga4-tracking",
      stage: 4,
      title: "GA4 + GTM + View Analytics",
      subtitle: `${metrics.totalViews.toLocaleString()} tracked views`,
      schedule: "Real-time",
      status: "active",
      badge: "GTM-MB7W8TXD",
      description:
        "Tracks every pageview via Google Tag (GTM-MB7W8TXD → GA4 Property 570334324) and records per-post views in D1 for /admin analytics.",
      details: [
        "GTM-MB7W8TXD active on all pages",
        "GA4 Property 570334324 connected",
        `D1 tracked article views: ${metrics.totalViews.toLocaleString()}`,
      ],
      linkHref: "/admin",
      linkLabel: "View Admin Analytics",
      icon: BarChart3,
    },
    {
      id: "search-console",
      stage: 4,
      title: "Google Search Console",
      subtitle: "Verified · 0 Sitemap Errors",
      schedule: "Continuous",
      status: "active",
      badge: "Connected",
      description:
        "Verified via googlef3998abc344291da.html with sitemap.xml and news-sitemap.xml downloaded cleanly. Connected via Service Account API.",
      details: [
        "Domain: https://globalpulsedaily.co.in/",
        "Sitemaps submitted & downloaded (0 errors)",
        "Search Console API authenticated",
      ],
      icon: Globe,
    },
    {
      id: "content-ideation",
      stage: 4,
      title: "Content Ideation & Tuning",
      subtitle: "ga_gsc_optimizer.py",
      schedule: "Every 48h / On-demand",
      status: "ready",
      badge: "Feedback Loop",
      description:
        "Cross-references GA4 engagement & Search Console queries (Positions 8–20 & Low CTR <2%) to refine headlines, meta tags, and feed keywords for Stage 1.",
      details: [
        "Finds striking-distance keywords (Pos 8–20)",
        "Flags low-CTR pages for headline/meta tuning",
        "Feeds winning topics back into RSS keywords",
      ],
      icon: FileSearch,
    },
  ];

  const stages = [
    { num: 1, label: "1. Discovery & Ingestion", color: "border-blue-300 bg-blue-50/50" },
    { num: 2, label: "2. AI Editorial & Pass Gate", color: "border-amber-300 bg-amber-50/50" },
    { num: 3, label: "3. Publication & Monetization", color: "border-emerald-300 bg-emerald-50/50" },
    { num: 4, label: "4. Analytics & Content Ideation", color: "border-purple-300 bg-purple-50/50" },
  ];

  const selected = nodes.find((n) => n.id === selectedId) || nodes[0];

  async function handleRunNow() {
    setRunning(true);
    setRunResult("");
    try {
      const res = await fetch("/api/admin/run-cron", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setRunResult(`Error: ${data.error || "Failed"}`);
      } else {
        setRunResult(
          `Run complete — Fetched: ${data.fetched}, Published: ${data.published}, Drafts: ${data.drafts}, Web Stories: ${data.webStories}`
        );
      }
    } catch {
      setRunResult("Request failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-950">
            Automation Workflow &amp; Pipeline Map
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            End-to-end visual map from RSS discovery and AI Pass Gate to
            publication, Web Stories, AdSense, and Search Console ideation.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunNow}
          disabled={running}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-xs font-semibold shadow-xs cursor-pointer shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? "Running Pipeline..." : "Run Hourly Pipeline Now"}
        </button>
      </div>

      {/* Live Execution Status Banner */}
      <div
        className={`rounded-xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
          running || liveStatus.state === "running"
            ? "bg-emerald-950 text-emerald-50 border-emerald-700"
            : "bg-stone-900 text-stone-100 border-stone-800"
        }`}
      >
        <div className="flex items-start sm:items-center gap-3">
          <span
            className={`mt-1 sm:mt-0 w-2.5 h-2.5 rounded-full shrink-0 ${
              running || liveStatus.state === "running"
                ? "bg-emerald-400 animate-ping"
                : "bg-emerald-400"
            }`}
          />
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              {running || liveStatus.state === "running"
                ? `LIVE EXECUTION · STAGE ${liveStatus.stage || 1}`
                : "PIPELINE STATUS · SCHEDULED (0 * * * *)"}
            </div>
            <div className="text-sm font-semibold text-white mt-0.5">
              {running && liveStatus.state !== "running"
                ? "Starting hourly pipeline..."
                : liveStatus.label}
            </div>
            {liveStatus.lastSummary && liveStatus.state === "idle" && (
              <div className="text-[11px] text-stone-400 mt-0.5">
                Last run: Fetched {liveStatus.lastSummary.fetched} · Published{" "}
                {liveStatus.lastSummary.published} · Drafts{" "}
                {liveStatus.lastSummary.drafts} · Web Stories{" "}
                {liveStatus.lastSummary.webStories}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs shrink-0">
          <div className="px-3 py-1.5 rounded-lg bg-black/30 border border-white/10">
            <span className="text-stone-400">Next Auto-Run: </span>
            <span className="font-mono font-bold text-white">
              {Math.floor(secondsToNext / 60)}m {String(secondsToNext % 60).padStart(2, "0")}s
            </span>
          </div>
        </div>
      </div>

      {runResult && (
        <div className="p-3.5 rounded-lg bg-stone-900 text-stone-100 text-xs font-mono flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{runResult}</span>
        </div>
      )}

      {/* n8n / Make-style 4-Stage Visual Flow */}
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[980px] grid grid-cols-4 gap-4">
          {stages.map((stage, sIdx) => {
            const stageNodes = nodes.filter((n) => n.stage === stage.num);
            const isStageRunning =
              (running || liveStatus.state === "running") &&
              liveStatus.stage === stage.num;
            return (
              <div
                key={stage.num}
                className={`rounded-xl border p-3.5 space-y-3 relative ${
                  isStageRunning
                    ? "ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/70"
                    : stage.color
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-800">
                    {stage.label}
                  </span>
                  {isStageRunning ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold uppercase animate-pulse">
                      Running
                    </span>
                  ) : (
                    sIdx < stages.length - 1 && (
                      <ArrowRight className="w-4 h-4 text-stone-400" />
                    )
                  )}
                </div>

                <div className="space-y-2.5">
                  {stageNodes.map((node) => {
                    const Icon = node.icon;
                    const isSelected = node.id === selectedId;
                    const isNodeRunning =
                      (running || liveStatus.state === "running") &&
                      liveStatus.nodeId === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedId(node.id)}
                        className={`w-full text-left p-3 rounded-lg border bg-white transition-all cursor-pointer ${
                          isNodeRunning
                            ? "border-emerald-600 ring-2 ring-emerald-500/40 shadow-md"
                            : isSelected
                            ? "border-stone-950 ring-2 ring-stone-900/15 shadow-sm"
                            : "border-stone-200 hover:border-stone-400"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="p-1.5 rounded-md bg-stone-100 text-stone-800 shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-stone-950 truncate">
                                {node.title}
                              </div>
                              <div className="text-[11px] text-stone-500 truncate">
                                {node.subtitle}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between text-[10px]">
                          <span className="text-stone-400 font-medium">
                            {node.schedule}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-semibold ${
                              isNodeRunning
                                ? "bg-emerald-600 text-white animate-pulse"
                                : node.status === "active"
                                ? "bg-emerald-100 text-emerald-800"
                                : node.status === "needs_key"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {isNodeRunning ? (
                              <Activity className="w-2.5 h-2.5" />
                            ) : node.status === "active" ? (
                              <CheckCircle2 className="w-2.5 h-2.5" />
                            ) : node.status === "needs_key" ? (
                              <AlertTriangle className="w-2.5 h-2.5" />
                            ) : (
                              <Sparkles className="w-2.5 h-2.5" />
                            )}
                            {isNodeRunning ? "RUNNING NOW" : node.badge}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Node Inspector */}
      <div className="bg-white border border-stone-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-stone-900 text-white">
              <selected.icon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-stone-950">
                {selected.title}
              </h2>
              <p className="text-xs text-stone-500">
                Stage {selected.stage} · Schedule: {selected.schedule}
              </p>
            </div>
          </div>

          {selected.linkHref && (
            <Link
              href={selected.linkHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-300 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              {selected.linkLabel} →
            </Link>
          )}
        </div>

        <p className="text-sm text-stone-700 mt-4 leading-relaxed">
          {selected.description}
        </p>

        <ul className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {selected.details.map((d) => (
            <li
              key={d}
              className="p-3 rounded-lg bg-stone-50 border border-stone-200 text-xs text-stone-700 font-medium"
            >
              {d}
            </li>
          ))}
        </ul>
      </div>

      {/* Live Issues, Solutions & Traffic Growth Suggestions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Diagnostics: Issues & Solutions */}
        <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3">
            <h2 className="font-serif text-lg font-bold text-stone-950 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Live Issues &amp; Solutions
            </h2>
            <span className="text-xs text-stone-500">Auto-diagnosed</span>
          </div>

          <div className="space-y-3 text-xs">
            {!metrics.hasAiKey ? (
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                <div className="font-bold text-amber-900">
                  Issue: AI Rewriter Key Missing on Worker
                </div>
                <p className="text-amber-800 leading-relaxed">
                  Without a <code className="font-mono">GEMINI_API_KEY</code> (
                  <code className="font-mono">AQ.</code> or{" "}
                  <code className="font-mono">AIza...</code>), new RSS stories
                  use the fallback template and are held as drafts by the SEO
                  Pass Gate.
                </p>
                <p className="font-semibold text-stone-900 pt-1">
                  Solution: Create a key at aistudio.google.com/apikey and add
                  it to Cloudflare Worker Secrets → GEMINI_API_KEY.
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-medium">
                ✓ AI Rewriter key is active on the Worker.
              </div>
            )}

            {!metrics.hasIndiaFeeds && (
              <div className="p-3.5 rounded-lg bg-blue-50 border border-blue-200 space-y-1">
                <div className="font-bold text-blue-900">
                  Issue: No India-Specific RSS Feeds (.co.in Match)
                </div>
                <p className="text-blue-800 leading-relaxed">
                  Your domain is <strong>.co.in</strong>, but current RSS feeds
                  are US-only. Adding India Tech, Business, and Cricket feeds
                  accelerates Google Discover &amp; Indian search traffic.
                </p>
                <Link
                  href="/admin/settings"
                  className="inline-block font-semibold text-blue-950 underline pt-1"
                >
                  Solution: Add India RSS feeds in Feeds &amp; Automation →
                </Link>
              </div>
            )}

            {metrics.draftsTotal > 15 && (
              <div className="p-3.5 rounded-lg bg-stone-50 border border-stone-200 space-y-1">
                <div className="font-bold text-stone-900">
                  Notice: {metrics.draftsTotal} Drafts in Review Queue
                </div>
                <p className="text-stone-600">
                  Clean out older fallback drafts in{" "}
                  <Link href="/admin" className="text-red-700 underline">
                    Dashboard &amp; Queue
                  </Link>{" "}
                  to keep the queue focused on fresh stories.
                </p>
              </div>
            )}

            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
              ✓ Daily Ramp Protection active: Day {metrics.dayNumber} cap is{" "}
              <strong>{metrics.dailyArticleLimit} articles/day</strong> and{" "}
              <strong>{metrics.dailyWebStoryLimit} Web Stories/day</strong>.
            </div>
          </div>
        </section>

        {/* Traffic Growth Playbook */}
        <section className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3">
            <h2 className="font-serif text-lg font-bold text-stone-950 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-red-700" />
              Traffic Growth Suggestions
            </h2>
            <span className="text-xs text-stone-500">SEO &amp; Discover</span>
          </div>

          <ul className="space-y-3 text-xs text-stone-700">
            <li className="p-3 rounded-lg bg-stone-50 border border-stone-200">
              <strong className="text-stone-950 block">
                1. Submit to Google Publisher Center (High Impact)
              </strong>
              Add <code className="font-mono">globalpulsedaily.co.in</code> +{" "}
              <code className="font-mono">/rss.xml</code> at{" "}
              <span className="underline">publishercenter.google.com</span> to
              unlock Google News &amp; Google Discover mobile traffic.
            </li>
            <li className="p-3 rounded-lg bg-stone-50 border border-stone-200">
              <strong className="text-stone-950 block">
                2. Push Web Stories to Google Discover (5/day)
              </strong>
              Share your top{" "}
              <Link href="/web-stories" className="text-red-700 underline">
                /web-stories
              </Link>{" "}
              links in Search Console URL Inspection—visual 9:16 stories get
              high mobile CTR.
            </li>
            <li className="p-3 rounded-lg bg-stone-50 border border-stone-200">
              <strong className="text-stone-950 block">
                3. 48-Hour GA4 + Search Console Optimization
              </strong>
              Once GA4 (<code className="font-mono">570334324</code>) &amp;
              Search Console record impressions, run{" "}
              <code className="font-mono">ga_gsc_optimizer.py</code> to boost
              CTR on Position 8–20 keywords.
            </li>
            <li className="p-3 rounded-lg bg-stone-50 border border-stone-200">
              <strong className="text-stone-950 block">
                4. WhatsApp &amp; Social Seeding
              </strong>
              Use the built-in WhatsApp &amp; X share buttons on breaking
              stories to drive initial engagement signals that trigger
              Google Discover.
            </li>
          </ul>
        </section>
      </div>

      {/* Individual Agent Work & Live Control Center */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-bold text-stone-950 flex items-center gap-2">
              <Bot className="w-5 h-5 text-red-700" />
              Individual Agent Work &amp; Live Activity
            </h2>
            <p className="text-xs text-stone-500">
              See exactly what each agent did across fetching, rewriting, SEO gating, indexing, growth, and monitoring.
            </p>
          </div>
        </div>

        {/* Agents 1–4 Individual Work Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                <Rss className="w-4 h-4 text-red-600" />
                Agent 1: News Fetcher
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                Active
              </span>
            </div>
            <p className="text-[11px] text-stone-600">
              Scans <strong>{metrics.enabledFeeds} RSS feeds</strong> hourly (US, World, Tech, Business{metrics.hasIndiaFeeds ? ", India" : ""}) and deduplicates trending stories.
            </p>
            <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-100">
              Schedule: <strong>Every 1h (0 * * * *)</strong>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-blue-600" />
                Agent 2: AI Rewriter
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  metrics.hasAiKey
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {metrics.hasAiKey ? "Gemini Ready" : "Needs Key"}
              </span>
            </div>
            <p className="text-[11px] text-stone-600">
              Rewrites each story to <strong>650–850 words</strong> (3–4 H2s) and routes to niche authors.
            </p>
            {recentPublished[0] && (
              <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-100 truncate">
                Latest: <strong>{recentPublished[0].authorName}</strong> · {recentPublished[0].category}
              </div>
            )}
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Agent 3: SEO &amp; AdSense Gate
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                13-Point Gate
              </span>
            </div>
            <p className="text-[11px] text-stone-600">
              Published today: <strong>{metrics.publishedToday}/{metrics.dailyArticleLimit}</strong> (Day {metrics.dayNumber}). Total live: <strong>{metrics.publishedTotal}</strong>, held drafts: <strong>{metrics.draftsTotal}</strong>.
            </p>
            <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-100">
              Enforces <strong>600+ words</strong> &amp; clean headlines
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-purple-600" />
                Agent 4: Visuals &amp; Stories
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                Web Stories
              </span>
            </div>
            <p className="text-[11px] text-stone-600">
              Finds clean topic-matched photos (no third-party logos) and builds <strong>{metrics.webStoriesToday}/{metrics.dailyWebStoryLimit}</strong> AMP Web Stories/day.
            </p>
            <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-100">
              <Link href="/web-stories" target="_blank" className="text-red-700 hover:underline font-medium">
                View Live Web Stories →
              </Link>
            </div>
          </div>
        </div>

        {/* Google Search Console Sitemap Automation */}
        <div className="bg-white rounded-xl p-5 border border-stone-200 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-red-600" />
                Google Search Console Sitemap Automation (Every 24 Hours)
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Dynamic sitemaps update instantly on publish; Cloudflare Cron syncs GSC every 24h.
                {gscSitemaps?.lastCheckedAt && (
                  <span className="ml-1 text-stone-600 font-medium">
                    Last checked: {formatRelativeTime(gscSitemaps.lastCheckedAt)}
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

          {gscSitemaps ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {gscSitemaps.sitemaps.map((sm) => {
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

              {gscSitemaps.permissionLevel === "restricted" && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                  <strong>Note (Auto-Resubmit Permission):</strong> Currently GSC API is{" "}
                  <strong>Read-Only (Restricted)</strong> — live status is tracked every 24h, and your{" "}
                  <code>/sitemap.xml</code> &amp; <code>/news-sitemap.xml</code> update automatically on
                  every post. Upgrade{" "}
                  <code className="font-mono">{gscSitemaps.serviceAccountEmail}</code> in GSC → Settings → Users and permissions.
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
              <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                <FileSearch className="w-4 h-4 text-red-600" />
                Agent 5: Google Index Checker &amp; Auto-Submitter (Articles + Web Stories)
              </h3>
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
                {indexingReport?.indexedCount ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
              <div className="text-blue-700 font-semibold">Submitted for Indexing</div>
              <div className="text-xl font-bold text-blue-900 mt-0.5">
                {indexingReport?.submittedCount ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-700 font-semibold">Not Indexed</div>
              <div className="text-xl font-bold text-amber-900 mt-0.5">
                {indexingReport?.notIndexedCount ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200">
              <div className="text-stone-600 font-semibold">Needs Owner Perm</div>
              <div className="text-xl font-bold text-stone-900 mt-0.5">
                {indexingReport?.permissionNeededCount ?? 0}
              </div>
            </div>
          </div>

          {indexingReport?.records && indexingReport.records.length > 0 ? (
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
                  {indexingReport.records.slice(0, 30).map((rec) => (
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
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Agent 6: SEO Growth &amp; Views Booster
                </h3>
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
                  {seoGrowthReport?.totalBoostedAllTime ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] text-emerald-700">Last Run</div>
                <div className="text-lg font-bold text-emerald-700">
                  +{seoGrowthReport?.lastRunCount ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200">
                <div className="text-[11px] text-stone-500">Updated</div>
                <div className="text-xs font-semibold text-stone-700 mt-1">
                  {seoGrowthReport?.lastRunAt
                    ? formatRelativeTime(seoGrowthReport.lastRunAt)
                    : "Pending"}
                </div>
              </div>
            </div>

            {seoGrowthReport?.lastActionSummary && (
              <div
                className={`p-2.5 rounded-lg border text-[11px] font-medium ${
                  seoGrowthReport.lastTriggerReason === "views_drop_recovery"
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-emerald-50 border-emerald-200 text-emerald-900"
                }`}
              >
                <strong>Last Action:</strong> {seoGrowthReport.lastActionSummary}
              </div>
            )}

            {seoGrowthReport?.recentBoosts && seoGrowthReport.recentBoosts.length > 0 ? (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {seoGrowthReport.recentBoosts.slice(0, 8).map((item) => {
                  const before = item.viewsBefore ?? 0;
                  const after = item.viewsAfter ?? before;
                  const delta = after - before;
                  return (
                    <div
                      key={`${item.id}-${item.boostedAt}`}
                      className="p-2.5 rounded-lg border border-stone-200 bg-stone-50/70 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-stone-900 line-clamp-1">
                          {item.metaTitle || item.title}
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            delta > 0
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-200 text-stone-700"
                          }`}
                        >
                          {before} → {after} views {delta > 0 ? `(+${delta})` : ""}
                        </span>
                      </div>
                      {item.actionSummary && (
                        <div className="text-[11px] text-stone-600">
                          Changes: <strong>{item.actionSummary}</strong>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
                        <span>
                          Keyword: <strong className="text-stone-700">{item.focusKeyword || "—"}</strong>
                        </span>
                        <span>
                          {item.internalLinksCount} internal links • {formatRelativeTime(item.boostedAt)}
                        </span>
                      </div>
                    </div>
                  );
                })}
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
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  Agent 7: Supervisor &amp; WhatsApp Alerts
                </h3>
                <p className="text-xs text-stone-500">
                  Monitors all 7 subsystems 24/7 (including Daily Views &amp; Revenue Drops) and sends WhatsApp digests.
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  (supervisorReport?.healthScore ?? 0) >= 85
                    ? "bg-emerald-100 text-emerald-800"
                    : (supervisorReport?.healthScore ?? 0) >= 60
                    ? "bg-amber-100 text-amber-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                Health: {supervisorReport?.healthScore ?? 0}%
              </span>
            </div>

            {supervisorReport?.viewsMonitor && (
              <div
                className={`p-3 rounded-lg border text-xs space-y-1 ${
                  supervisorReport.viewsMonitor.isDropAlert
                    ? "bg-red-50 border-red-200 text-red-900"
                    : "bg-blue-50 border-blue-200 text-blue-900"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                  <span>Daily Views &amp; Revenue Monitor</span>
                  <span>
                    Today: {supervisorReport.viewsMonitor.todayViews} views ($
                    {supervisorReport.viewsMonitor.revenueTodayUsd.toFixed(2)}) · Yest:{" "}
                    {supervisorReport.viewsMonitor.yesterdayViews} views ($
                    {supervisorReport.viewsMonitor.revenueYesterdayUsd.toFixed(2)})
                  </span>
                </div>
                <div className="text-[11px]">{supervisorReport.viewsMonitor.alertMessage}</div>
              </div>
            )}

            {supervisorReport?.gscPerformance && (
              <div className="p-3 rounded-lg border border-stone-200 bg-stone-50 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-stone-900">
                  <span>Google Search Console (7d Performance)</span>
                  <span>
                    {supervisorReport.gscPerformance.clicks7d} clicks ·{" "}
                    {supervisorReport.gscPerformance.impressions7d} impr ·{" "}
                    {supervisorReport.gscPerformance.ctr7d}% CTR · Pos{" "}
                    {supervisorReport.gscPerformance.avgPosition7d || "—"}
                  </span>
                </div>
                <div className="text-[11px] text-stone-600">
                  {supervisorReport.gscPerformance.diagnosis}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {(supervisorReport?.checks ?? []).map((chk) => (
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
                {supervisorReport?.whatsappText && (
                  <a
                    href={`https://wa.me/${waPhone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                      supervisorReport.whatsappText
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
              {supervisorReport?.whatsappConfig?.lastSendStatus && (
                <div className="text-[11px] text-emerald-800">
                  Last WhatsApp status: <strong>{supervisorReport.whatsappConfig.lastSendStatus}</strong>
                  {supervisorReport.whatsappConfig.lastSentAt
                    ? ` (${formatRelativeTime(supervisorReport.whatsappConfig.lastSentAt)})`
                    : ""}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
