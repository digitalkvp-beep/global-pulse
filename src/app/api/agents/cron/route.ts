import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { runHourlyAutomation, type CronEnv } from "@/lib/cloudflare/cron";

export async function POST(req: Request) {
  const expected = process.env.AGENTS_API_KEY;
  const auth = req.headers.get("authorization") || "";
  if (!expected || auth !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const ctx = await getCloudflareContext({ async: true });
    const env = (ctx?.env || {}) as CronEnv;
    const result = await runHourlyAutomation(env);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Cron run failed" },
      { status: 500 }
    );
  }
}
