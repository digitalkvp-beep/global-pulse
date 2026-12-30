import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getIndexingReport, runIndexingAgent } from "@/lib/indexing-agent";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const report = await getIndexingReport();
  return NextResponse.json({ ok: true, report });
}

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const report = await runIndexingAgent(undefined, 10);
  return NextResponse.json({ ok: true, report });
}
