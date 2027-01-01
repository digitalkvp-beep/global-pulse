import { NextResponse } from "next/server";
import {
  getAdminSession,
  getVerifiedEditorIdentity,
} from "@/lib/admin-auth";
import {
  getAllArticles,
  getAutomationSettings,
  getDashboardStats,
  getPublishedCountToday,
  saveArticle,
} from "@/lib/repository";
import { slugify } from "@/lib/seo";
import {
  computeMaterialContentHash,
  getDailyPublishSchedule,
  validatePublicationGate,
} from "@/lib/seo-gate";
import type { Article, ArticleStatus, EditorAttestations } from "@/types/news";

export async function GET(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status") as ArticleStatus | null;

  const [articles, stats] = await Promise.all([
    getAllArticles(statusParam || undefined),
    getDashboardStats(),
  ]);

  return NextResponse.json({ articles, stats });
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<Article>;
    if (!body.title?.trim()) {
      return NextResponse.json(
        { error: "Headline (title) is required." },
        { status: 400 }
      );
    }

    const slug = body.slug?.trim() ? slugify(body.slug) : slugify(body.title);
    const targetStatus: ArticleStatus = body.status ?? "draft";
    const nowIso = new Date().toISOString();
    const contentHash = computeMaterialContentHash({ ...body, slug });

    const rawAtt = body.attestations as Record<string, unknown> | undefined;
    const attestations =
      rawAtt && typeof rawAtt === "object"
        ? ({
            sourcesVerified: rawAtt.sourcesVerified as boolean,
            originalValueConfirmed: rawAtt.originalValueConfirmed as boolean,
            imageRightsConfirmed: rawAtt.imageRightsConfirmed as boolean,
            bylineAccurate: rawAtt.bylineAccurate as boolean,
            attestedBy: getVerifiedEditorIdentity(session),
            attestedAt: nowIso,
            contentHash,
            note:
              typeof rawAtt.note === "string" && rawAtt.note.trim()
                ? rawAtt.note.trim()
                : undefined,
          } satisfies EditorAttestations)
        : undefined;

    const candidate: Partial<Article> = { ...body, slug, attestations };

    if (targetStatus === "published") {
      const [settings, publishedToday] = await Promise.all([
        getAutomationSettings(),
        getPublishedCountToday(),
      ]);
      const schedule = getDailyPublishSchedule(settings.rampStartDate);
      const gateResult = validatePublicationGate({
        article: candidate,
        targetStatus,
        isAutomated: false,
        publishedToday,
        dailyCap: schedule.dailyArticleLimit,
      });
      if (!gateResult.allowed) {
        return NextResponse.json(
          {
            error: `Publication blocked: ${gateResult.reasons.join(" ")}`,
            gate: gateResult.seoGate,
            reasons: gateResult.reasons,
          },
          { status: 422 }
        );
      }
    }

    const saved = await saveArticle(candidate);
    return NextResponse.json({ article: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save article" },
      { status: 500 }
    );
  }
}
