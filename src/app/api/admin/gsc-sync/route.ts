import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getStoredGscSnapshot, syncGscSitemaps } from "@/lib/gsc";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const stored = await getStoredGscSnapshot();
  if (stored) {
    return NextResponse.json({ ok: true, snapshot: stored });
  }
  const fresh = await syncGscSitemaps();
  return NextResponse.json({ ok: Boolean(fresh), snapshot: fresh });
}

export async function POST() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const snapshot = await syncGscSitemaps();
  return NextResponse.json({ ok: Boolean(snapshot), snapshot });
}
