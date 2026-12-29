import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getAutomationSettings,
  getDashboardStats,
  getFeedSources,
  getPublishedCountToday,
  getWebStoriesCountToday,
} from "@/lib/repository";
import { getDailyPublishSchedule } from "@/lib/seo-gate";
import { getPipelineStatus } from "@/lib/pipeline-status";
import { AdminShell } from "@/components/admin/AdminShell";
import { WorkflowCanvas } from "@/components/admin/WorkflowCanvas";

export const dynamic = "force-dynamic";

export default async function AdminWorkflowPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [stats, feeds, settings, publishedToday, webStoriesToday, liveStatus] =
    await Promise.all([
      getDashboardStats(),
      getFeedSources(),
      getAutomationSettings(),
      getPublishedCountToday(),
      getWebStoriesCountToday(),
      getPipelineStatus(),
    ]);

  const schedule = getDailyPublishSchedule(settings.rampStartDate);
  const hasAiKey = Boolean(
    process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
  );
  const enabledFeeds = feeds.filter((f) => f.enabled);
  const hasIndiaFeeds = enabledFeeds.some(
    (f) => f.url.includes("gl=IN") || f.url.includes("ceid=IN")
  );

  return (
    <AdminShell userEmail={session.email} authMode={session.mode}>
      <WorkflowCanvas
        initialLiveStatus={liveStatus}
        metrics={{
          enabledFeeds: enabledFeeds.length,
          hasIndiaFeeds,
          publishedTotal: stats.published,
          draftsTotal: stats.drafts,
          publishedToday,
          dailyArticleLimit: schedule.dailyArticleLimit,
          dayNumber: schedule.dayNumber,
          webStoriesToday,
          dailyWebStoryLimit: schedule.dailyWebStoryLimit,
          totalViews: stats.totalViews,
          hasAiKey,
        }}
      />
    </AdminShell>
  );
}
