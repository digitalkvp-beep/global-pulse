import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getAuthors,
  getPublishedArticles,
  getAutomationSettings,
  getDashboardStats,
  getFeedSources,
  getPublishedCountToday,
  getWebStoriesCountToday,
} from "@/lib/repository";
import { getDailyPublishSchedule } from "@/lib/seo-gate";
import { getPipelineStatus } from "@/lib/pipeline-status";
import { getStoredGscSnapshot } from "@/lib/gsc";
import { getIndexingReport } from "@/lib/indexing-agent";
import { getSeoGrowthReport } from "@/lib/seo-growth-agent";
import {
  getStoredSupervisorReport,
  runSupervisorAgent,
} from "@/lib/supervisor-agent";
import { AdminShell } from "@/components/admin/AdminShell";
import { WorkflowCanvas } from "@/components/admin/WorkflowCanvas";

export const dynamic = "force-dynamic";

export default async function AdminWorkflowPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [
    stats,
    feeds,
    settings,
    publishedToday,
    webStoriesToday,
    liveStatus,
    gscSitemaps,
    indexingReport,
    seoGrowthReport,
    storedSupervisor,
    allArticles,
    authors,
  ] = await Promise.all([
    getDashboardStats(),
    getFeedSources(),
    getAutomationSettings(),
    getPublishedCountToday(),
    getWebStoriesCountToday(),
    getPipelineStatus(),
    getStoredGscSnapshot(),
    getIndexingReport(),
    getSeoGrowthReport(),
    getStoredSupervisorReport(),
    getPublishedArticles({ limit: 8 }),
    getAuthors(),
  ]);

  const authorMap = new Map(authors.map((au) => [au.id, au.name]));
  const supervisorReport = storedSupervisor ?? (await runSupervisorAgent());
  const recentPublished = allArticles
    .slice(0, 8)
    .map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      category: a.category,
      authorName: authorMap.get(a.authorId) || "Global Pulse Desk",
      publishedAt: a.publishedAt,
    }));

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
        initialGscSitemaps={gscSitemaps}
        initialIndexingReport={indexingReport}
        initialSeoGrowthReport={seoGrowthReport}
        initialSupervisorReport={supervisorReport}
        recentPublished={recentPublished}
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
