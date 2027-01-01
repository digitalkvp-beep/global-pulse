import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getAllWebStories,
  getAutomationSettings,
  getWebStoriesCountToday,
} from "@/lib/repository";
import { getDailyPublishSchedule } from "@/lib/seo-gate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status") as "draft" | "published" | null;

  const [stories, settings, webStoriesToday] = await Promise.all([
    getAllWebStories(statusParam || undefined),
    getAutomationSettings(),
    getWebStoriesCountToday(),
  ]);
  const schedule = getDailyPublishSchedule(settings.rampStartDate);

  return NextResponse.json({
    stories,
    webStoriesToday,
    dailyLimit: schedule.dailyWebStoryLimit,
  });
}
