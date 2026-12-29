import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { getAuthors } from "@/lib/repository";
import { AdminShell } from "@/components/admin/AdminShell";
import { PostEditor } from "@/components/admin/PostEditor";

export const dynamic = "force-dynamic";

export default async function NewArticlePage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const authors = await getAuthors();

  return (
    <AdminShell userEmail={session.email} authMode={session.mode}>
      <PostEditor article={null} authors={authors} />
    </AdminShell>
  );
}
