"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { PipelineLiveStatus } from "@/lib/pipeline-status";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  CheckCircle2,
  Clock,
  Database,
  DollarSign,
  FileSearch,
  Globe,
  Image as ImageIcon,
  Layers,
  Play,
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

export function WorkflowCanvas({
  metrics,
  initialLiveStatus,
}: {
  metrics: WorkflowMetrics;
  initialLiveStatus?: PipelineLiveStatus;
}) {
  const [selectedId, setSelectedId] = useState<string>("cron-trigger");
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<string>("");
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
    </div>
  );
}
