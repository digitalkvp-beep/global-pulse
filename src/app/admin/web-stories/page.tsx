import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getAllWebStories,
  getAutomationSettings,
  getWebStoriesCountToday,
} from "@/lib/repository";
import { getDailyPublishSchedule } from "@/lib/seo-gate";
import { AdminShell } from "@/components/admin/AdminShell";
import { WebStoriesAdminClient } from "@/components/admin/WebStoriesAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminWebStoriesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [stories, settings, todayCount] = await Promise.all([
    getAllWebStories(),
    getAutomationSettings(),
    getWebStoriesCountToday(),
  ]);
  const schedule = getDailyPublishSchedule(settings.rampStartDate);

  return (
    <AdminShell userEmail={session.email} authMode={session.mode}>
      <WebStoriesAdminClient
        initialStories={stories}
        initialTodayCount={todayCount}
        dailyLimit={schedule.dailyWebStoryLimit}
      />
    </AdminShell>
  );
}
