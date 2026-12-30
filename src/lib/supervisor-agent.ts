import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getD1Database } from "@/lib/cloudflare/d1";
import { getPipelineStatus } from "@/lib/pipeline-status";
import { getIndexingReport } from "@/lib/indexing-agent";
import { getSeoGrowthReport } from "@/lib/seo-growth-agent";
import { getStoredGscSnapshot } from "@/lib/gsc";
import { getDailyPublishSchedule } from "@/lib/seo-gate";

export interface SupervisorCheck {
  name: string;
  status: "ok" | "warning" | "error";
  detail: string;
}

export interface WhatsAppConfig {
  enabled: boolean;
  phone: string; // e.g. 919876543210
  callmebotApiKey: string;
  lastSentAt?: string;
  lastSendStatus?: string;
}

export interface SupervisorReport {
  overallStatus: "healthy" | "warning" | "attention_needed";
  healthScore: number;
  checkedAt: string;
  checks: SupervisorCheck[];
  whatsappText: string;
  whatsappConfig: WhatsAppConfig;
}

async function ensureMetaTable(): Promise<void> {
  const d1 = await getD1Database();
  if (!d1) return;
  try {
    await d1
      .prepare(
        `CREATE TABLE IF NOT EXISTS system_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        )`
      )
      .run();
  } catch {
    // ignore
  }
}

export async function getWhatsAppConfig(): Promise<WhatsAppConfig> {
  const fallback: WhatsAppConfig = {
    enabled: false,
    phone: "",
    callmebotApiKey: "",
  };
  const d1 = await getD1Database();
  if (!d1) return fallback;
  await ensureMetaTable();
  try {
    const row = await d1
      .prepare("SELECT value FROM system_meta WHERE key = 'whatsapp_config' LIMIT 1")
      .first<{ value: string }>();
    if (!row?.value) return fallback;
    return { ...fallback, ...(JSON.parse(row.value) as Partial<WhatsAppConfig>) };
  } catch {
    return fallback;
  }
}

export async function saveWhatsAppConfig(cfg: Partial<WhatsAppConfig>): Promise<WhatsAppConfig> {
  const current = await getWhatsAppConfig();
  const next: WhatsAppConfig = {
    ...current,
    ...cfg,
    phone: (cfg.phone ?? current.phone).replace(/[^0-9]/g, ""),
    callmebotApiKey: (cfg.callmebotApiKey ?? current.callmebotApiKey).trim(),
  };
  const d1 = await getD1Database();
  if (d1) {
    await ensureMetaTable();
    await d1
      .prepare(
        `INSERT INTO system_meta (key, value, updatedAt)
         VALUES ('whatsapp_config', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`
      )
      .bind(JSON.stringify(next), new Date().toISOString())
      .run();
  }
  return next;
}

export async function sendWhatsAppMessage(
  text: string,
  explicitCfg?: WhatsAppConfig
): Promise<{ sent: boolean; detail: string }> {
  const cfg = explicitCfg ?? (await getWhatsAppConfig());

  // 1. Check Meta WhatsApp Cloud API env secrets if configured
  let metaToken = process.env.WHATSAPP_CLOUD_TOKEN;
  let metaPhoneId = process.env.WHATSAPP_PHONE_ID;
  let metaTo = process.env.WHATSAPP_TO || cfg.phone;
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as
      | {
          WHATSAPP_CLOUD_TOKEN?: string;
          WHATSAPP_PHONE_ID?: string;
          WHATSAPP_TO?: string;
        }
      | undefined;
    metaToken = metaToken || env?.WHATSAPP_CLOUD_TOKEN;
    metaPhoneId = metaPhoneId || env?.WHATSAPP_PHONE_ID;
    metaTo = metaTo || env?.WHATSAPP_TO || "";
  } catch {
    // ignore
  }

  if (metaToken && metaPhoneId && metaTo) {
    try {
      const resp = await fetch(
        `https://graph.facebook.com/v20.0/${metaPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${metaToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: metaTo,
            type: "text",
            text: { body: text },
          }),
        }
      );
      if (resp.ok) {
        return { sent: true, detail: "Sent via WhatsApp Cloud API" };
      }
      return { sent: false, detail: `WhatsApp Cloud API HTTP ${resp.status}` };
    } catch (err) {
      return {
        sent: false,
        detail: err instanceof Error ? err.message : "Cloud API failed",
      };
    }
  }

  // 2. CallMeBot Free WhatsApp API
  if (cfg.enabled && cfg.phone && cfg.callmebotApiKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        cfg.phone
      )}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(cfg.callmebotApiKey)}`;
      const resp = await fetch(url);
      if (resp.ok) {
        return { sent: true, detail: `Sent to +${cfg.phone} via CallMeBot` };
      }
      return { sent: false, detail: `CallMeBot HTTP ${resp.status}` };
    } catch (err) {
      return {
        sent: false,
        detail: err instanceof Error ? err.message : "CallMeBot failed",
      };
    }
  }

  return { sent: false, detail: "WhatsApp auto-push not configured yet" };
}

export async function getStoredSupervisorReport(): Promise<SupervisorReport | null> {
  const d1 = await getD1Database();
  if (!d1) return null;
  await ensureMetaTable();
  try {
    const row = await d1
      .prepare("SELECT value FROM system_meta WHERE key = 'supervisor_report' LIMIT 1")
      .first<{ value: string }>();
    if (!row?.value) return null;
    return JSON.parse(row.value) as SupervisorReport;
  } catch {
    return null;
  }
}

export async function runSupervisorAgent(options?: {
  forceWhatsApp?: boolean;
  hasAiKey?: boolean;
}): Promise<SupervisorReport> {
  const d1 = await getD1Database();
  const nowIso = new Date().toISOString();
  const checks: SupervisorCheck[] = [];

  const [pipeline, indexReport, seoGrowth, gscSnap, waCfg] = await Promise.all([
    getPipelineStatus(),
    getIndexingReport(),
    getSeoGrowthReport(),
    getStoredGscSnapshot(),
    getWhatsAppConfig(),
  ]);

  let publishedTotal = 0;
  let draftsTotal = 0;
  let todayViews = 0;
  let totalViews = 0;

  if (d1) {
    try {
      const artCounts = await d1
        .prepare(
          "SELECT status, COUNT(*) as cnt, COALESCE(SUM(views), 0) as v FROM articles GROUP BY status"
        )
        .all<{ status: string; cnt: number; v: number }>();
      for (const r of artCounts.results ?? []) {
        if (r.status === "published") {
          publishedTotal = Number(r.cnt || 0);
          totalViews += Number(r.v || 0);
        } else if (r.status === "draft") {
          draftsTotal = Number(r.cnt || 0);
        }
      }

      const todayPrefix = nowIso.slice(0, 10);
      const vRow = await d1
        .prepare("SELECT COUNT(*) as cnt FROM view_events WHERE viewedAt >= ?")
        .bind(todayPrefix)
        .first<{ cnt: number }>();
      todayViews = Number(vRow?.cnt || 0);
    } catch {
      // ignore
    }
  }

  // 1. Hourly Cron Check
  const lastRunMs = pipeline.lastRunAt ? new Date(pipeline.lastRunAt).getTime() : 0;
  const hoursSinceRun = lastRunMs ? (Date.now() - lastRunMs) / 3600000 : 99;
  checks.push({
    name: "Hourly Cron Pipeline",
    status: hoursSinceRun <= 2 ? "ok" : "warning",
    detail: pipeline.lastRunAt
      ? `Last run ${Math.round(hoursSinceRun * 10) / 10}h ago (${
          pipeline.lastSummary?.published ?? 0
        } published)`
      : "Waiting for first scheduled hourly run",
  });

  // 2. AI Rewriter Key Check
  const aiReady =
    options?.hasAiKey ?? Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
  checks.push({
    name: "Gemini AI Rewriter",
    status: aiReady ? "ok" : "error",
    detail: aiReady
      ? "GEMINI_API_KEY active (gemini-3.5-flash-lite)"
      : "Missing GEMINI_API_KEY on Worker",
  });

  // 3. Content & Daily Ramp
  const schedule = getDailyPublishSchedule();
  checks.push({
    name: "Content & SEO Pass Gate",
    status: publishedTotal > 0 ? "ok" : "warning",
    detail: `${publishedTotal} live articles, ${draftsTotal} drafts (Cap: ${schedule.dailyArticleLimit}/day)`,
  });

  // 4. Agent 5 Indexing Check
  checks.push({
    name: "Agent 5 (Index Checker)",
    status:
      indexReport.permissionNeededCount > 0
        ? "warning"
        : indexReport.totalTracked > 0
        ? "ok"
        : "warning",
    detail:
      indexReport.permissionNeededCount > 0
        ? `${indexReport.indexedCount} indexed, ${indexReport.permissionNeededCount} need GSC Owner permission`
        : `${indexReport.indexedCount} indexed, ${indexReport.submittedCount} submitted`,
  });

  // 5. Agent 6 SEO Growth Booster
  checks.push({
    name: "Agent 6 (SEO Views Booster)",
    status: seoGrowth.totalBoostedAllTime > 0 ? "ok" : "warning",
    detail: `${seoGrowth.totalBoostedAllTime} articles SEO-boosted (last run: ${seoGrowth.lastRunCount})`,
  });

  // 6. GSC Sitemaps
  const gscErrors = (gscSnap?.sitemaps ?? []).reduce(
    (acc, s) => acc + Number(s.errors || 0),
    0
  );
  checks.push({
    name: "GSC Sitemaps (24h Sync)",
    status: gscErrors === 0 ? "ok" : "error",
    detail: gscSnap
      ? `${gscSnap.sitemaps.length} sitemaps healthy (${gscErrors} errors)`
      : "Pending first GSC sync",
  });

  const okCount = checks.filter((c) => c.status === "ok").length;
  const errCount = checks.filter((c) => c.status === "error").length;
  const healthScore = Math.round((okCount / checks.length) * 100);
  const overallStatus: SupervisorReport["overallStatus"] =
    errCount > 0 ? "attention_needed" : okCount === checks.length ? "healthy" : "warning";

  const istTime = new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const whatsappText = [
    `*Global Pulse Daily — Supervisor Update* (${istTime} IST)`,
    `Health: *${healthScore}%* (${overallStatus.toUpperCase()})`,
    `Views Today: *${todayViews}* | All-Time: *${totalViews}*`,
    `Live Posts: *${publishedTotal}* | Drafts: *${draftsTotal}*`,
    `SEO Boosted (Agent 6): *${seoGrowth.totalBoostedAllTime}*`,
    `Indexed (Agent 5): *${indexReport.indexedCount}* | Submitted: *${indexReport.submittedCount}*`,
    ``,
    ...checks.map(
      (c) => `${c.status === "ok" ? "✅" : c.status === "warning" ? "⚠️" : "❌"} ${c.name}: ${c.detail}`
    ),
    ``,
    `Dashboard: https://globalpulsedaily.co.in/admin/analytics`,
  ].join("\n");

  // Auto-send WhatsApp if configured (throttled to 6h for routine healthy updates, immediate if forced or error)
  const lastSentMs = waCfg.lastSentAt ? new Date(waCfg.lastSentAt).getTime() : 0;
  const shouldSend =
    options?.forceWhatsApp ||
    (waCfg.enabled &&
      (overallStatus === "attention_needed" || Date.now() - lastSentMs >= 6 * 3600000));

  let updatedWaCfg = waCfg;
  if (shouldSend) {
    const sendRes = await sendWhatsAppMessage(whatsappText, waCfg);
    updatedWaCfg = {
      ...waCfg,
      lastSentAt: sendRes.sent ? nowIso : waCfg.lastSentAt,
      lastSendStatus: sendRes.detail,
    };
    await saveWhatsAppConfig(updatedWaCfg);
  }

  const report: SupervisorReport = {
    overallStatus,
    healthScore,
    checkedAt: nowIso,
    checks,
    whatsappText,
    whatsappConfig: updatedWaCfg,
  };

  if (d1) {
    await ensureMetaTable();
    await d1
      .prepare(
        `INSERT INTO system_meta (key, value, updatedAt)
         VALUES ('supervisor_report', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`
      )
      .bind(JSON.stringify(report), nowIso)
      .run();
  }

  return report;
}
