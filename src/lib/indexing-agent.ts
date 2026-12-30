import crypto from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getD1Database } from "@/lib/cloudflare/d1";
import { getSiteUrl } from "@/lib/seo";

export interface UrlIndexRecord {
  url: string;
  type: "article" | "web-story";
  title: string;
  status: "indexed" | "submitted" | "not_indexed" | "permission_needed";
  verdict: string;
  coverageState: string;
  lastCheckedAt: string;
  lastSubmittedAt?: string;
  lastError?: string;
}

export interface IndexingAgentReport {
  totalTracked: number;
  indexedCount: number;
  submittedCount: number;
  notIndexedCount: number;
  permissionNeededCount: number;
  lastRunAt: string;
  serviceAccountEmail?: string;
  records: UrlIndexRecord[];
}

const SITE_URL = "https://globalpulsedaily.co.in/";

async function getServiceAccountRaw(explicitJson?: string): Promise<string | null> {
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

async function mintAccessToken(
  saRaw: string,
  scopes: string[]
): Promise<{ token: string; email: string } | null> {
  const sa = JSON.parse(saRaw) as { client_email?: string; private_key?: string };
  if (!sa.client_email || !sa.private_key) return null;

  const now = Math.floor(Date.now() / 1000);
  const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const header = b64({ alg: "RS256", typ: "JWT" });
  const claim = b64({
    iss: sa.client_email,
    scope: scopes.join(" "),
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

async function ensureIndexStatusTable(): Promise<void> {
  const d1 = await getD1Database();
  if (!d1) return;
  try {
    await d1
      .prepare(
        `CREATE TABLE IF NOT EXISTS url_index_status (
          url TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          title TEXT NOT NULL,
          status TEXT NOT NULL,
          verdict TEXT NOT NULL,
          coverageState TEXT NOT NULL,
          lastCheckedAt TEXT NOT NULL,
          lastSubmittedAt TEXT,
          lastError TEXT
        )`
      )
      .run();
  } catch {
    // ignore
  }
}

export async function getIndexingReport(): Promise<IndexingAgentReport> {
  const d1 = await getD1Database();
  const empty: IndexingAgentReport = {
    totalTracked: 0,
    indexedCount: 0,
    submittedCount: 0,
    notIndexedCount: 0,
    permissionNeededCount: 0,
    lastRunAt: "",
    records: [],
  };
  if (!d1) return empty;

  await ensureIndexStatusTable();
  const { results } = await d1
    .prepare(
      `SELECT url, type, title, status, verdict, coverageState, lastCheckedAt, lastSubmittedAt, lastError
       FROM url_index_status
       ORDER BY lastCheckedAt DESC
       LIMIT 100`
    )
    .all<UrlIndexRecord>();

  const records = results ?? [];
  return {
    totalTracked: records.length,
    indexedCount: records.filter((r) => r.status === "indexed").length,
    submittedCount: records.filter((r) => r.status === "submitted").length,
    notIndexedCount: records.filter((r) => r.status === "not_indexed").length,
    permissionNeededCount: records.filter((r) => r.status === "permission_needed").length,
    lastRunAt: records[0]?.lastCheckedAt || "",
    serviceAccountEmail: "firebase-adminsdk-fbsvc@global-pulse-a5a0e.iam.gserviceaccount.com",
    records,
  };
}

export async function runIndexingAgent(
  explicitSaJson?: string,
  maxChecksPerRun = 8
): Promise<IndexingAgentReport> {
  const d1 = await getD1Database();
  if (!d1) return getIndexingReport();
  await ensureIndexStatusTable();

  const baseUrl = getSiteUrl();
  const [artRes, wsRes, existingRes] = await Promise.all([
    d1
      .prepare(
        "SELECT slug, title FROM articles WHERE status = 'published' ORDER BY publishedAt DESC LIMIT 60"
      )
      .all<{ slug: string; title: string }>(),
    d1
      .prepare(
        "SELECT slug, title FROM web_stories WHERE status = 'published' ORDER BY publishedAt DESC LIMIT 40"
      )
      .all<{ slug: string; title: string }>(),
    d1
      .prepare("SELECT url, status, lastCheckedAt FROM url_index_status")
      .all<{ url: string; status: string; lastCheckedAt: string }>(),
  ]);

  const existingMap = new Map(
    (existingRes.results ?? []).map((r) => [r.url, r])
  );

  const allUrls: Array<{ url: string; type: "article" | "web-story"; title: string }> = [
    ...(artRes.results ?? []).map((a) => ({
      url: `${baseUrl}/article/${a.slug}`,
      type: "article" as const,
      title: a.title,
    })),
    ...(wsRes.results ?? []).map((w) => ({
      url: `${baseUrl}/web-stories/${w.slug}`,
      type: "web-story" as const,
      title: w.title,
    })),
  ];

  // Prioritize unchecked URLs, then non-indexed URLs sorted oldest-checked first
  const candidates = allUrls
    .filter((u) => existingMap.get(u.url)?.status !== "indexed")
    .sort((a, b) => {
      const aTime = existingMap.get(a.url)?.lastCheckedAt || "";
      const bTime = existingMap.get(b.url)?.lastCheckedAt || "";
      return aTime.localeCompare(bTime);
    })
    .slice(0, maxChecksPerRun);

  const saRaw = await getServiceAccountRaw(explicitSaJson);
  const gscAuth = saRaw
    ? await mintAccessToken(saRaw, ["https://www.googleapis.com/auth/webmasters.readonly"])
    : null;
  const idxAuth = saRaw
    ? await mintAccessToken(saRaw, ["https://www.googleapis.com/auth/indexing"])
    : null;

  const nowIso = new Date().toISOString();

  for (const item of candidates) {
    let status: UrlIndexRecord["status"] = "not_indexed";
    let verdict = "UNKNOWN";
    let coverageState = "Not checked yet";
    let lastSubmittedAt: string | undefined;
    let lastError: string | undefined;

    if (gscAuth) {
      try {
        const inspectResp = await fetch(
          "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${gscAuth.token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              inspectionUrl: item.url,
              siteUrl: SITE_URL,
            }),
          }
        );

        if (inspectResp.ok) {
          const inspectData = (await inspectResp.json()) as {
            inspectionResult?: {
              indexStatusResult?: {
                verdict?: string;
                coverageState?: string;
              };
            };
          };
          verdict = inspectData.inspectionResult?.indexStatusResult?.verdict || "NEUTRAL";
          coverageState =
            inspectData.inspectionResult?.indexStatusResult?.coverageState || "Unknown";

          if (verdict === "PASS") {
            status = "indexed";
          } else {
            status = "not_indexed";
          }
        } else if (inspectResp.status === 403) {
          status = "permission_needed";
          verdict = "FORBIDDEN";
          coverageState = "GSC Full/Owner permission required for URL Inspection";
          lastError = `URL Inspection HTTP 403`;
        } else {
          lastError = `URL Inspection HTTP ${inspectResp.status}`;
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Inspection failed";
      }
    }

    // If not indexed, request immediate indexing via Google Indexing API
    if (status !== "indexed" && idxAuth) {
      try {
        const pubResp = await fetch(
          "https://indexing.googleapis.com/v3/urlNotifications:publish",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idxAuth.token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              url: item.url,
              type: "URL_UPDATED",
            }),
          }
        );
        if (pubResp.ok) {
          status = "submitted";
          lastSubmittedAt = nowIso;
          lastError = undefined;
        } else if (pubResp.status === 403) {
          if (status !== "permission_needed") status = "permission_needed";
          lastError =
            "Indexing API requires Service Account as Owner in GSC & Indexing API enabled in GCP";
        } else {
          lastError = `Indexing API HTTP ${pubResp.status}`;
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Indexing submit failed";
      }
    }

    await d1
      .prepare(
        `INSERT INTO url_index_status (url, type, title, status, verdict, coverageState, lastCheckedAt, lastSubmittedAt, lastError)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(url) DO UPDATE SET
           type = excluded.type,
           title = excluded.title,
           status = excluded.status,
           verdict = excluded.verdict,
           coverageState = excluded.coverageState,
           lastCheckedAt = excluded.lastCheckedAt,
           lastSubmittedAt = COALESCE(excluded.lastSubmittedAt, url_index_status.lastSubmittedAt),
           lastError = excluded.lastError`
      )
      .bind(
        item.url,
        item.type,
        item.title,
        status,
        verdict,
        coverageState,
        nowIso,
        lastSubmittedAt ?? null,
        lastError ?? null
      )
      .run();
  }

  return getIndexingReport();
}
