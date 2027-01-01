import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MAX_DAILY_PUBLISH_CAP,
  computeMaterialContentHash,
  evaluateSeoPassGate,
  getDailyPublishSchedule,
  validateEditorAttestations,
  validatePublicationGate,
} from "../src/lib/seo-gate.ts";

function makeValidContent(wordCount = 640) {
  const words = Array.from({ length: wordCount }, (_, i) => `word${i + 1}`).join(" ");
  const mid = Math.floor(words.length / 2);
  return `## Background and Context\n\n${words.slice(0, mid)}\n\n## Policy and Industry Impact\n\n${words.slice(mid)}`;
}

function makeValidArticle() {
  return {
    title: "Global Regulators Finalize Cross-Border Grid Standards",
    subtitle: "Energy ministers agree on shared interoperability benchmarks for 2027.",
    slug: "global-regulators-finalize-cross-border-grid-standards",
    excerpt:
      "Energy ministries across major regions agreed on shared grid standards to improve cross-border transmission.",
    content: makeValidContent(640),
    category: "world",
    authorId: "author-elena-vance",
    tags: ["energy", "grid", "policy"],
    sourceUrls: [
      {
        title: "International Energy Agency Policy Release",
        url: "https://www.iea.org/news/grid-standards-2027",
        publisher: "IEA",
      },
    ],
    featuredImage: {
      url: "https://example.com/grid.jpg",
      alt: "High-voltage electrical transmission towers at dusk",
      caption: "Grid interconnection infrastructure.",
      credit: "IEA",
    },
    seo: {
      metaTitle: "Global Regulators Finalize Cross-Border Grid Standards",
      metaDescription:
        "Energy ministries across major regions agreed on shared grid standards to improve cross-border power transmission and reliability.",
      focusKeyword: "cross-border grid standards",
    },
  };
}

function makeValidAttestations(article) {
  return {
    sourcesVerified: true,
    originalValueConfirmed: true,
    imageRightsConfirmed: true,
    bylineAccurate: true,
    attestedBy: "editor@globalpulsedaily.co.in",
    attestedAt: new Date().toISOString(),
    contentHash: computeMaterialContentHash(article),
  };
}

test("draft-only automation: scheduled/automated jobs cannot publish even with valid SEO & attestations", () => {
  const article = makeValidArticle();
  const res = validatePublicationGate({
    article: {
      ...article,
      attestations: makeValidAttestations(article),
    },
    targetStatus: "published",
    isAutomated: true,
    publishedToday: 0,
    dailyCap: 10,
  });

  assert.equal(res.allowed, false);
  assert.ok(
    res.reasons.some((r) => r.includes("Automated ingestion and scheduled jobs cannot publish"))
  );
});

test("draft-only automation: cron, /api/agents, and /api/agents/web-stories never auto-publish", () => {
  const root = process.cwd();
  const cronSrc = fs.readFileSync(path.join(root, "src/lib/cloudflare/cron.ts"), "utf8");
  const agentsSrc = fs.readFileSync(path.join(root, "src/app/api/agents/route.ts"), "utf8");
  const webStoriesSrc = fs.readFileSync(
    path.join(root, "src/app/api/agents/web-stories/route.ts"),
    "utf8"
  );

  assert.equal(cronSrc.includes("SET status = 'published'"), false);
  assert.equal(cronSrc.includes('article.status = "published"'), false);
  assert.equal(cronSrc.includes('status: "published"'), false);
  assert.equal(cronSrc.includes("'published', ?, 0"), false);
  assert.ok(cronSrc.includes('article.status = "draft"'));
  assert.ok(cronSrc.includes('status: "draft"'));

  assert.equal(agentsSrc.includes('status: shouldPublish ? "published" : "draft"'), false);
  assert.ok(agentsSrc.includes('status: "draft"'));
  assert.ok(agentsSrc.includes("isAutomated: true"));

  assert.equal(webStoriesSrc.includes('status: "published"'), false);
  assert.ok(webStoriesSrc.includes('status: "draft"'));
});

test("missing or malformed attestations: rejects string 'false', 'true', 1, null, or missing fields", () => {
  const base = makeValidArticle();
  const hash = computeMaterialContentHash(base);

  const missingAll = validatePublicationGate({
    article: base,
    targetStatus: "published",
    isAutomated: false,
    publishedToday: 0,
  });
  assert.equal(missingAll.allowed, false);

  for (const malformed of ["false", "true", 1, 0, null, undefined]) {
    const check = validateEditorAttestations(
      {
        ...makeValidAttestations(base),
        sourcesVerified: malformed,
      },
      hash
    );
    assert.equal(check.valid, false, `Expected sourcesVerified=${String(malformed)} to fail`);
  }

  // Verify admin API routes do not coerce attestations with Boolean()
  const root = process.cwd();
  const postRoute = fs.readFileSync(path.join(root, "src/app/api/admin/articles/route.ts"), "utf8");
  const patchRoute = fs.readFileSync(
    path.join(root, "src/app/api/admin/articles/[id]/route.ts"),
    "utf8"
  );
  assert.equal(postRoute.includes("Boolean(body.attestations"), false);
  assert.equal(postRoute.includes("Boolean(rawAtt"), false);
  assert.equal(patchRoute.includes("Boolean(body.attestations"), false);
  assert.equal(patchRoute.includes("Boolean(rawAtt"), false);
});

test("stale attestations: substantive edits to drafts or published articles require fresh attestations", () => {
  const original = { ...makeValidArticle(), status: "published" };
  const oldAttestations = makeValidAttestations(original);

  // Substantive edit to content with stale attestations from original -> blocked
  const edited = {
    ...original,
    content: `${original.content}\n\nAdditional unreviewed claim added after review.`,
    attestations: oldAttestations,
  };
  const res = validatePublicationGate({
    article: edited,
    targetStatus: "published",
    existingArticle: original,
    isAutomated: false,
    publishedToday: 0,
  });
  assert.equal(res.allowed, false);
  assert.ok(res.reasons.some((r) => r.includes("Stale attestation")));

  // Fresh attestations bound to edited content -> allowed
  const freshRes = validatePublicationGate({
    article: {
      ...edited,
      attestations: makeValidAttestations(edited),
    },
    targetStatus: "published",
    existingArticle: original,
    isAutomated: false,
    publishedToday: 0,
  });
  assert.equal(freshRes.allowed, true);
});

test("10/day maximum cap enforced and existing unedited live posts preserved", () => {
  const scheduleOld = getDailyPublishSchedule("2025-01-01T00:00:00Z");
  assert.equal(scheduleOld.dailyArticleLimit, MAX_DAILY_PUBLISH_CAP);
  assert.equal(MAX_DAILY_PUBLISH_CAP, 10);

  const article = makeValidArticle();
  const overCap = validatePublicationGate({
    article: { ...article, attestations: makeValidAttestations(article) },
    targetStatus: "published",
    existingStatus: "draft",
    isAutomated: false,
    publishedToday: 10,
    dailyCap: 10,
  });
  assert.equal(overCap.allowed, false);
  assert.ok(overCap.reasons.some((r) => r.includes("Daily publication maximum (10/day) reached")));

  // Legacy/existing published post without substantive material changes remains preserved
  const preserveLive = validatePublicationGate({
    article,
    targetStatus: "published",
    existingArticle: { ...article, status: "published" },
    isAutomated: false,
    publishedToday: 10,
    dailyCap: 10,
  });
  assert.equal(preserveLive.allowed, true);

  // Fail closed when existingStatus is published but existingArticle is null/unavailable
  const failClosed = validatePublicationGate({
    article,
    targetStatus: "published",
    existingStatus: "published",
    existingArticle: null,
    isAutomated: false,
    publishedToday: 0,
    dailyCap: 10,
  });
  assert.equal(failClosed.allowed, false);
  assert.ok(failClosed.reasons.some((r) => r.includes("Editor attestations are required")));
});

test("length check is labeled as editorial heuristic, not Google/AdSense policy", () => {
  const thin = { ...makeValidArticle(), content: "## Heading\n\nShort text.\n\n## Second\n\nMore text." };
  const gate = evaluateSeoPassGate(thin);
  assert.equal(gate.passed, false);
  assert.ok(gate.reasons.some((r) => r.includes("editorial heuristic")));
  assert.equal(
    gate.reasons.some((r) => r.includes("required for AdSense")),
    false
  );
});

test("successful manual publication: passes with literal true attestations bound to current content", () => {
  const article = makeValidArticle();
  const res = validatePublicationGate({
    article: {
      ...article,
      attestations: makeValidAttestations(article),
    },
    targetStatus: "published",
    existingStatus: "draft",
    isAutomated: false,
    publishedToday: 3,
    dailyCap: 10,
  });

  assert.equal(res.allowed, true);
  assert.equal(res.reasons.length, 0);
  assert.equal(res.seoGate.passed, true);
  assert.equal(res.seoGate.score, 100);
});
