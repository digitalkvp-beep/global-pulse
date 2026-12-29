import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { getAnalyticsData } from "@/lib/analytics";
import { AdminShell } from "@/components/admin/AdminShell";
import { AnalyticsDashboardClient } from "@/components/admin/AnalyticsDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const initialData = await getAnalyticsData();

  return (
    <AdminShell userEmail={session.email} authMode={session.mode}>
      <AnalyticsDashboardClient initialData={initialData} />
    </AdminShell>
  );
}
