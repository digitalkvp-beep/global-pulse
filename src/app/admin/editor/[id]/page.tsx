import { notFound, redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { getArticleById, getAuthors } from "@/lib/repository";
import { AdminShell } from "@/components/admin/AdminShell";
import { PostEditor } from "@/components/admin/PostEditor";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditArticlePage({ params }: PageProps) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const { id } = await params;
  const [article, authors] = await Promise.all([
    getArticleById(id),
    getAuthors(),
  ]);
  if (!article) notFound();

  return (
    <AdminShell userEmail={session.email} authMode={session.mode}>
      <PostEditor article={article} authors={authors} />
    </AdminShell>
  );
}
