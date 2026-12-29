import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getPipelineStatus } from "@/lib/pipeline-status";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = await getPipelineStatus();
  const now = new Date();
  const nextHour = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      now.getUTCHours() + 1,
      0,
      0
    )
  );
  const secondsToNextCron = Math.max(
    0,
    Math.floor((nextHour.getTime() - now.getTime()) / 1000)
  );

  return NextResponse.json({
    ok: true,
    status,
    nextCronAt: nextHour.toISOString(),
    secondsToNextCron,
  });
}
