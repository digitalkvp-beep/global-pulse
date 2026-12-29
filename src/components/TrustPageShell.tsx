import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getPublishedArticles } from "@/lib/repository";

interface TrustPageShellProps {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}

export async function TrustPageShell({
  title,
  eyebrow,
  children,
}: TrustPageShellProps) {
  const published = await getPublishedArticles({ limit: 5 });
  const breaking = published.filter((a) => a.isBreaking);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader breakingArticles={breaking} />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-stone-200 rounded-xl p-6 sm:p-10">
          <span className="text-xs font-bold uppercase tracking-widest text-red-700">
            {eyebrow}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-stone-950 mt-2 pb-4 border-b border-stone-200">
            {title}
          </h1>
          <div className="article-prose mt-6">{children}</div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
