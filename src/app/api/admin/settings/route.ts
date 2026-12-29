import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import {
  deleteFeedSource,
  getAutomationSettings,
  getFeedSources,
  saveAutomationSettings,
  saveFeedSource,
} from "@/lib/repository";
import type { AutomationSettings, FeedSource } from "@/types/news";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const [feedSources, settings] = await Promise.all([
    getFeedSources(),
    getAutomationSettings(),
  ]);
  return NextResponse.json({ feedSources, settings });
}

export async function PUT(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      settings?: Partial<AutomationSettings>;
      feedSource?: FeedSource;
      deleteFeedId?: string;
    };

    if (body.deleteFeedId) {
      await deleteFeedSource(body.deleteFeedId);
    }
    if (body.feedSource) {
      await saveFeedSource(body.feedSource);
    }
    if (body.settings) {
      await saveAutomationSettings(body.settings);
    }

    const [feedSources, settings] = await Promise.all([
      getFeedSources(),
      getAutomationSettings(),
    ]);
    return NextResponse.json({ feedSources, settings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings" },
      { status: 500 }
    );
  }
}
