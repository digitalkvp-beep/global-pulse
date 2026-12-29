import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { getAllArticles, getDashboardStats } from "@/lib/repository";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const [articles, stats] = await Promise.all([
    getAllArticles(),
    getDashboardStats(),
  ]);

  return (
    <AdminShell userEmail={session.email} authMode={session.mode}>
      <AdminDashboardClient initialArticles={articles} initialStats={stats} />
    </AdminShell>
  );
}
