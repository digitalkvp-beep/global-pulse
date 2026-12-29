import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAdminSession } from "@/lib/admin-auth";
import { runHourlyAutomation, type CronEnv } from "@/lib/cloudflare/cron";

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = (ctx?.env || {}) as CronEnv;
    const result = await runHourlyAutomation(env);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Pipeline run failed" },
      { status: 500 }
    );
  }
}
