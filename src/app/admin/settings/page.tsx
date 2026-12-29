import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import {
  getAuthors,
  getAutomationSettings,
  getFeedSources,
} from "@/lib/repository";
import { AdminShell } from "@/components/admin/AdminShell";
import { SettingsClient } from "@/components/admin/SettingsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const [feeds, settings, authors] = await Promise.all([
    getFeedSources(),
    getAutomationSettings(),
    getAuthors(),
  ]);

  return (
    <AdminShell userEmail={session.email} authMode={session.mode}>
      <SettingsClient
        initialFeeds={feeds}
        initialSettings={settings}
        authors={authors}
      />
    </AdminShell>
  );
}
