import { NextResponse } from "next/server";
import {
  getAdminSession,
  getVerifiedEditorIdentity,
} from "@/lib/admin-auth";
import {
  getAutomationSettings,
  getWebStoriesCountToday,
  getWebStoryById,
  saveWebStory,
} from "@/lib/repository";
import { slugify } from "@/lib/seo";
import {
  computeWebStoryContentHash,
  getDailyPublishSchedule,
  validateWebStoryPublicationGate,
} from "@/lib/seo-gate";
import type { EditorAttestations, WebStory } from "@/types/news";

interface Context {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: Request, { params }: Context) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await getWebStoryById(id);
  if (!existing) {
    return NextResponse.json({ error: "Web Story not found" }, { status: 404 });
  }

  try {
    const body = (await req.json()) as Partial<WebStory>;
    const slug = body.slug ? slugify(body.slug) : existing.slug;
    const nowIso = new Date().toISOString();

    const mergedBase: WebStory = {
      ...existing,
      ...body,
      id,
      slug,
      title: (body.title ?? existing.title).trim(),
      coverImage: (body.coverImage ?? existing.coverImage).trim(),
      slides: body.slides ?? existing.slides,
      status: body.status ?? existing.status,
      publishedAt:
        body.status === "published" && existing.status !== "published"
          ? body.publishedAt || nowIso
          : existing.publishedAt,
    };

    const mergedHash = computeWebStoryContentHash(mergedBase);
    const substantiveChange = computeWebStoryContentHash(existing) !== mergedHash;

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
      attestations = undefined;
    }

    const merged: WebStory = { ...mergedBase, attestations };

    if (merged.status === "published") {
      const [settings, webStoriesToday] = await Promise.all([
        getAutomationSettings(),
        getWebStoriesCountToday(),
      ]);
      const schedule = getDailyPublishSchedule(settings.rampStartDate);
      const gate = validateWebStoryPublicationGate({
        story: merged,
        targetStatus: "published",
        existingStory: existing,
        isAutomated: false,
        webStoriesToday,
        dailyCap: schedule.dailyWebStoryLimit,
      });
      if (!gate.allowed) {
        return NextResponse.json(
          {
            error: `Web Story publication blocked: ${gate.reasons.join(" ")}`,
            reasons: gate.reasons,
          },
          { status: 422 }
        );
      }
    }

    const saved = await saveWebStory(merged, { isAutomated: false });
    return NextResponse.json({ story: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update Web Story" },
      { status: 500 }
    );
  }
}
