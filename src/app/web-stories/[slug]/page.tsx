import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WebStoryPlayer } from "@/components/WebStoryPlayer";
import { getWebStoryBySlug } from "@/lib/repository";
import { SITE_NAME, getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const story = await getWebStoryBySlug(slug);
  if (!story) return { title: "Web Story Not Found" };

  const baseUrl = getSiteUrl();
  const url = `${baseUrl}/web-stories/${story.slug}`;
  const ogImage = story.coverImage.startsWith("http")
    ? story.coverImage
    : `${baseUrl}${story.coverImage}`;

  return {
    title: `${story.title} — Web Story`,
    description: story.slides[0]?.text || story.title,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: story.title,
      description: story.slides[0]?.text || story.title,
      siteName: SITE_NAME,
      images: [{ url: ogImage, alt: story.title }],
    },
  };
}

export default async function WebStoryDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const story = await getWebStoryBySlug(slug);
  if (!story) notFound();

  return <WebStoryPlayer story={story} />;
}
