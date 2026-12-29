import type { D1Database } from "@/lib/cloudflare/d1";
import { getD1Database } from "@/lib/cloudflare/d1";

export interface PipelineLiveStatus {
  state: "idle" | "running";
  stage: number; // 0 = idle, 1..4 = active stage
  nodeId: string; // e.g. "agent-fetcher", "agent-rewriter", "pass-gate", "d1-publish", "seo-distribution"
  label: string;
  updatedAt: string;
  lastRunAt?: string;
  lastSummary?: {
    fetched: number;
    published: number;
    drafts: number;
    webStories: number;
  };
}

export async function updatePipelineStatus(
  db: D1Database,
  status: PipelineLiveStatus
): Promise<void> {
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS system_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        )`
      )
      .run();
    await db
      .prepare(
        `INSERT INTO system_meta (key, value, updatedAt)
         VALUES ('pipeline_live_status', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`
      )
      .bind(JSON.stringify(status), status.updatedAt)
      .run();
  } catch {
    // Non-fatal
  }
}

export async function getPipelineStatus(): Promise<PipelineLiveStatus> {
  const fallback: PipelineLiveStatus = {
    state: "idle",
    stage: 0,
    nodeId: "cron-trigger",
    label: "Idle — Waiting for next hourly Cron (0 * * * *)",
    updatedAt: new Date().toISOString(),
  };

  const d1 = await getD1Database();
  if (!d1) return fallback;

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
    const row = await d1
      .prepare("SELECT value FROM system_meta WHERE key = 'pipeline_live_status' LIMIT 1")
      .first<{ value: string }>();
    if (!row?.value) return fallback;
    const parsed = JSON.parse(row.value) as PipelineLiveStatus;
    // If a run crashed >5 mins ago and stayed 'running', auto-recover display to idle
    if (
      parsed.state === "running" &&
      Date.now() - new Date(parsed.updatedAt).getTime() > 5 * 60 * 1000
    ) {
      return {
        ...parsed,
        state: "idle",
        stage: 0,
        label: "Idle — Waiting for next hourly Cron (0 * * * *)",
      };
    }
    return parsed;
  } catch {
    return fallback;
  }
}
