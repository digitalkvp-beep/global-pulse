import { NextResponse } from "next/server";
import {
  getAdminSession,
  getVerifiedEditorIdentity,
} from "@/lib/admin-auth";
import {
  deleteArticle,
  getArticleById,
  getAutomationSettings,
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

interface Context {
  params: Promise<{ id: string }>;
}

export async function GET(_req: Request, { params }: Context) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const article = await getArticleById(id);
  if (!article) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }
  return NextResponse.json({ article });
}

export async function PATCH(req: Request, { params }: Context) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const existing = await getArticleById(id);
  if (!existing) {
    return NextResponse.json({ error: "Article not found" }, { status: 404 });
  }

  try {
    const body = (await req.json()) as Partial<Article>;
    const slug = body.slug ? slugify(body.slug) : existing.slug;
    const nowIso = new Date().toISOString();
    const mergedBase: Partial<Article> = { ...existing, ...body, slug };
    const mergedHash = computeMaterialContentHash(mergedBase);
    const substantiveChange = computeMaterialContentHash(existing) !== mergedHash;

    const rawAtt = body.attestations as Record<string, unknown> | undefined;
    let attestations: EditorAttestations | undefined;
    if (rawAtt && typeof rawAtt === "object") {
      attestations = {
        sourcesVerified: rawAtt.sourcesVerified as boolean,
        originalValueConfirmed: rawAtt.originalValueConfirmed as boolean,
        imageRightsConfirmed: rawAtt.imageRightsConfirmed as boolean,
        bylineAccurate: rawAtt.bylineAccurate as boolean,
        attestedBy: getVerifiedEditorIdentity(session),
        attestedAt: nowIso,
        contentHash: mergedHash,
        note:
          typeof rawAtt.note === "string" && rawAtt.note.trim()
            ? rawAtt.note.trim()
            : undefined,
      };
    } else if (!substantiveChange && existing.attestations) {
      attestations = existing.attestations;
    } else {
      // Substantive edit without fresh attestations invalidates prior attestations
      attestations = undefined;
    }

    const merged: Partial<Article> = { ...mergedBase, attestations };
    const targetStatus: ArticleStatus = merged.status ?? existing.status;

    if (targetStatus === "published") {
      const [settings, publishedToday] = await Promise.all([
        getAutomationSettings(),
        getPublishedCountToday(),
      ]);
      const schedule = getDailyPublishSchedule(settings.rampStartDate);
      const gateResult = validatePublicationGate({
        article: merged,
        targetStatus,
        existingArticle: existing,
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

    const saved = await saveArticle({ ...body, id, slug, attestations });
    return NextResponse.json({ article: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, { params }: Context) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  await deleteArticle(id);
  return NextResponse.json({ deleted: true });
}
