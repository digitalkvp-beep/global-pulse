import crypto from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getD1Database } from "@/lib/cloudflare/d1";

export interface GscSitemapEntry {
  path: string;
  lastSubmitted?: string;
  lastDownloaded?: string;
  isPending?: boolean;
  warnings?: string;
  errors?: string;
  contents?: Array<{ type: string; submitted?: string; indexed?: string }>;
}

export interface GscSyncSnapshot {
  siteUrl: string;
  serviceAccountEmail: string;
  permissionLevel: "full" | "restricted" | "unknown";
  lastCheckedAt: string;
  lastSubmittedAt?: string;
  syncIntervalHours: number;
  sitemaps: GscSitemapEntry[];
  lastError?: string;
}

const SITE_URL = "https://globalpulsedaily.co.in/";
const SITEMAPS = [
  "https://globalpulsedaily.co.in/sitemap.xml",
  "https://globalpulsedaily.co.in/news-sitemap.xml",
];

async function getGscServiceAccountJson(explicitJson?: string): Promise<string | null> {
  if (explicitJson) return explicitJson;
  if (process.env.GSC_SERVICE_ACCOUNT_JSON) return process.env.GSC_SERVICE_ACCOUNT_JSON;
  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = ctx?.env as { GSC_SERVICE_ACCOUNT_JSON?: string } | undefined;
    if (env?.GSC_SERVICE_ACCOUNT_JSON) return env.GSC_SERVICE_ACCOUNT_JSON;
  } catch {
    // ignore outside Cloudflare
  }
  return null;
}

async function getGscAccessToken(saRaw: string): Promise<{ token: string; email: string } | null> {
  const sa = JSON.parse(saRaw) as { client_email?: string; private_key?: string };
  if (!sa.client_email || !sa.private_key) return null;

  const now = Math.floor(Date.now() / 1000);
  const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const header = b64({ alg: "RS256", typ: "JWT" });
  const claim = b64({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/webmasters",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });
  const unsigned = `${header}.${claim}`;
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(sa.private_key, "base64url");
  const jwt = `${unsigned}.${sig}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) return null;
  return { token: tokenJson.access_token, email: sa.client_email };
}

async function ensureGscMetaTable(): Promise<void> {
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

export async function getStoredGscSnapshot(): Promise<GscSyncSnapshot | null> {
  const d1 = await getD1Database();
  if (!d1) return null;
  await ensureGscMetaTable();
  try {
    const row = await d1
      .prepare("SELECT value FROM system_meta WHERE key = 'gsc_sitemap_sync' LIMIT 1")
      .first<{ value: string }>();
    if (!row?.value) return null;
    return JSON.parse(row.value) as GscSyncSnapshot;
  } catch {
    return null;
  }
}

async function saveGscSnapshot(snapshot: GscSyncSnapshot): Promise<void> {
  const d1 = await getD1Database();
  if (!d1) return;
  await ensureGscMetaTable();
  try {
    await d1
      .prepare(
        `INSERT INTO system_meta (key, value, updatedAt)
         VALUES ('gsc_sitemap_sync', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`
      )
      .bind(JSON.stringify(snapshot), snapshot.lastCheckedAt)
      .run();
  } catch {
    // ignore
  }
}

export async function syncGscSitemaps(explicitJson?: string): Promise<GscSyncSnapshot | null> {
  const saRaw = await getGscServiceAccountJson(explicitJson);
  if (!saRaw) return null;

  const auth = await getGscAccessToken(saRaw);
  if (!auth) return null;

  const site = encodeURIComponent(SITE_URL);
  const nowIso = new Date().toISOString();
  let permissionLevel: "full" | "restricted" | "unknown" = "unknown";
  let lastSubmittedAt: string | undefined;
  let lastError: string | undefined;

  // Attempt PUT for both sitemaps (requires Full permission in GSC)
  let putSucceeded = true;
  for (const sm of SITEMAPS) {
    const putRes = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${site}/sitemaps/${encodeURIComponent(sm)}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${auth.token}` },
      }
    );
    if (putRes.status === 403) {
      putSucceeded = false;
      permissionLevel = "restricted";
      lastError =
        "Service account has Restricted (read-only) access in GSC. Upgrade it to Full permission to enable automated PUT resubmission.";
      break;
    }
    if (!putRes.ok) {
      putSucceeded = false;
      lastError = `GSC PUT failed (${putRes.status})`;
    }
  }

  if (putSucceeded) {
    permissionLevel = "full";
    lastSubmittedAt = nowIso;
  }

  // Always read latest sitemaps list from GSC
  let sitemaps: GscSitemapEntry[] = [];
  const listRes = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${site}/sitemaps`,
    { headers: { Authorization: `Bearer ${auth.token}` } }
  );
  if (listRes.ok) {
    const listJson = (await listRes.json()) as { sitemap?: GscSitemapEntry[] };
    sitemaps = listJson.sitemap ?? [];
    if (permissionLevel === "unknown") permissionLevel = "restricted";
  }

  const prev = await getStoredGscSnapshot();
  const snapshot: GscSyncSnapshot = {
    siteUrl: SITE_URL,
    serviceAccountEmail: auth.email,
    permissionLevel,
    lastCheckedAt: nowIso,
    lastSubmittedAt: lastSubmittedAt ?? prev?.lastSubmittedAt,
    syncIntervalHours: 24,
    sitemaps,
    lastError,
  };

  await saveGscSnapshot(snapshot);
  return snapshot;
}

export interface GscSearchPerformance {
  clicks7d: number;
  impressions7d: number;
  ctr7d: number;
  avgPosition7d: number;
  clicksPrev7d: number;
  impressionsPrev7d: number;
  diagnosis: string;
  fetchedAt: string;
}

export async function fetchGscSearchPerformance(
  explicitJson?: string
): Promise<GscSearchPerformance | null> {
  const saRaw = await getGscServiceAccountJson(explicitJson);
  if (!saRaw) return null;
  const auth = await getGscAccessToken(saRaw);
  if (!auth) return null;

  const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
  const now = new Date();
  const end7 = new Date(now.getTime() - 1 * 86400000);
  const start7 = new Date(now.getTime() - 8 * 86400000);
  const endPrev = new Date(now.getTime() - 9 * 86400000);
  const startPrev = new Date(now.getTime() - 16 * 86400000);

  const site = encodeURIComponent(SITE_URL);
  const queryRange = async (startDate: string, endDate: string) => {
    const res = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ startDate, endDate }),
      }
    );
    if (!res.ok) return { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    const json = (await res.json()) as {
      rows?: Array<{ clicks?: number; impressions?: number; ctr?: number; position?: number }>;
    };
    const row = json.rows?.[0];
    return {
      clicks: Number(row?.clicks || 0),
      impressions: Number(row?.impressions || 0),
      ctr: Math.round(Number(row?.ctr || 0) * 1000) / 10,
      position: Math.round(Number(row?.position || 0) * 10) / 10,
    };
  };

  try {
    const [curr, prev] = await Promise.all([
      queryRange(fmtDate(start7), fmtDate(end7)),
      queryRange(fmtDate(startPrev), fmtDate(endPrev)),
    ]);

    let diagnosis = "Collecting initial Google Search Console impressions (new domain).";
    if (curr.impressions > 0 && prev.impressions > 0) {
      if (curr.clicks < prev.clicks * 0.8 && curr.impressions >= prev.impressions * 0.9) {
        diagnosis = "CTR drop (impressions steady, clicks down) — Agent 6 title/snippet optimization active.";
      } else if (curr.impressions < prev.impressions * 0.8) {
        diagnosis = "Impressions drop — Agent 5 indexing & fresh trending content prioritization active.";
      } else {
        diagnosis = "Search impressions & clicks stable/growing.";
      }
    } else if (curr.impressions > 0) {
      diagnosis = `First ${curr.impressions} Search impressions recorded (Avg Pos ${curr.position}).`;
    }

    return {
      clicks7d: curr.clicks,
      impressions7d: curr.impressions,
      ctr7d: curr.ctr,
      avgPosition7d: curr.position,
      clicksPrev7d: prev.clicks,
      impressionsPrev7d: prev.impressions,
      diagnosis,
      fetchedAt: now.toISOString(),
    };
  } catch {
    return null;
  }
}
