import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const DATA_STORE = path.join(ROOT, ".data", "store.json");
const AGENTS_KEY = "test-agents-secret";

process.env.AGENTS_API_KEY = AGENTS_KEY;
// Ensure local store is used instead of Firebase REST during tests
delete process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
delete process.env.FIREBASE_PROJECT_ID;

// Register loader hooks to resolve @/* -> ./src/* and stub next/headers + next/server
let sessionCookieValue = "";
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/headers") {
      return { url: "virtual:next-headers", shortCircuit: true };
    }
    if (specifier === "next/server") {
      return { url: "virtual:next-server", shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      const rel = specifier.slice(2);
      for (const candidate of [
        path.join(ROOT, "src", `${rel}.ts`),
        path.join(ROOT, "src", `${rel}.tsx`),
        path.join(ROOT, "src", rel, "index.ts"),
      ]) {
        if (fs.existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file://") &&
      !path.extname(specifier)
    ) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname);
      for (const ext of [".ts", ".tsx", "/index.ts"]) {
        const candidate = path.join(parentDir, `${specifier}${ext}`);
        if (fs.existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "virtual:next-headers") {
      return {
        format: "module",
        shortCircuit: true,
        source: `
          export async function cookies() {
            return {
              get(name) {
                if (name === "gp_admin_session" && globalThis.__TEST_SESSION_COOKIE__) {
                  return { value: globalThis.__TEST_SESSION_COOKIE__ };
                }
                return undefined;
              }
            };
          }
        `,
      };
    }
    if (url === "virtual:next-server") {
      return {
        format: "module",
        shortCircuit: true,
        source: `
          export class NextResponse extends Response {
            constructor(body, init) {
              super(body, init);
              this.cookies = { set() {}, delete() {} };
            }
            static json(data, init = {}) {
              const headers = new Headers(init.headers);
              if (!headers.has("content-type")) headers.set("content-type", "application/json");
              return new NextResponse(JSON.stringify(data), { ...init, headers });
            }
          }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { signSessionToken } = await import("../src/lib/admin-auth.ts");
const { POST: sessionPost } = await import("../src/app/api/admin/session/route.ts");
const { POST: agentsPost } = await import("../src/app/api/agents/route.ts");
const { POST: webStoriesPost } = await import("../src/app/api/agents/web-stories/route.ts");
const { POST: adminCreateArticle } = await import("../src/app/api/admin/articles/route.ts");
const { PATCH: adminPatchArticle } = await import("../src/app/api/admin/articles/[id]/route.ts");
const { GET: adminWebStoriesGet } = await import("../src/app/api/admin/web-stories/route.ts");
const { PATCH: adminWebStoryPatch } = await import("../src/app/api/admin/web-stories/[id]/route.ts");

process.env.ADMIN_DEMO_PASSCODE = "test-passcode";

sessionCookieValue = signSessionToken({
  uid: "shared-admin-passcode",
  email: "shared-admin (passcode-authenticated)",
  mode: "demo",
  exp: Date.now() + 3600_000,
});
globalThis.__TEST_SESSION_COOKIE__ = sessionCookieValue;

function makeValidContent(wordCount = 640) {
  const words = Array.from({ length: wordCount }, (_, i) => `word${i + 1}`).join(" ");
  const mid = Math.floor(words.length / 2);
  return `## Background and Context\n\n${words.slice(0, mid)}\n\n## Policy and Industry Impact\n\n${words.slice(mid)}`;
}

function makeValidPayload(overrides = {}) {
  return {
    title: "Global Regulators Finalize Cross-Border Grid Standards",
    subtitle: "Energy ministers agree on shared interoperability benchmarks for 2027.",
    slug: `global-regulators-grid-${Date.now()}`,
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
    ...overrides,
  };
}

let hadOriginalStore = false;
let originalStoreBackup = null;

test.before(() => {
  if (fs.existsSync(DATA_STORE)) {
    hadOriginalStore = true;
    originalStoreBackup = fs.readFileSync(DATA_STORE, "utf8");
  }
});

test.after(() => {
  if (hadOriginalStore && originalStoreBackup !== null) {
    fs.writeFileSync(DATA_STORE, originalStoreBackup, "utf8");
  } else if (fs.existsSync(DATA_STORE)) {
    fs.unlinkSync(DATA_STORE);
  }
});

test("route execution: POST /api/agents forces draft even with autoPublish=true", async () => {
  const req = new Request("http://localhost/api/agents", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${AGENTS_KEY}`,
    },
    body: JSON.stringify(makeValidPayload({ autoPublish: true, status: "published" })),
  });
  const res = await agentsPost(req);
  assert.equal(res.status, 201);
  const json = await res.json();
  assert.equal(json.status, "draft");
  assert.equal(json.article.status, "draft");
});

test("route execution: POST /api/agents/web-stories forces draft even if status=published sent", async () => {
  const req = new Request("http://localhost/api/agents/web-stories", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${AGENTS_KEY}`,
    },
    body: JSON.stringify({
      title: "Automated Story Draft Test",
      status: "published",
      slides: [{ headline: "Slide 1", text: "Summary", imageUrl: "/images/hero-summit.jpg" }],
    }),
  });
  const res = await webStoriesPost(req);
  assert.equal(res.status, 201);
  const json = await res.json();
  assert.equal(json.story.status, "draft");
});

test("route execution: POST /api/admin/articles rejects missing and malformed attestations", async () => {
  const missingRes = await adminCreateArticle(
    new Request("http://localhost/api/admin/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(makeValidPayload({ status: "published" })),
    })
  );
  assert.equal(missingRes.status, 422);

  const malformedRes = await adminCreateArticle(
    new Request("http://localhost/api/admin/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        makeValidPayload({
          status: "published",
          attestations: {
            sourcesVerified: "false",
            originalValueConfirmed: true,
            imageRightsConfirmed: 1,
            bylineAccurate: true,
          },
        })
      ),
    })
  );
  assert.equal(malformedRes.status, 422);
});

test("route execution: POST & PATCH /api/admin/articles/[id] enforce fresh attestations on publish and substantive edits", async () => {
  const createRes = await adminCreateArticle(
    new Request("http://localhost/api/admin/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        makeValidPayload({
          status: "published",
          attestations: {
            sourcesVerified: true,
            originalValueConfirmed: true,
            imageRightsConfirmed: true,
            bylineAccurate: true,
          },
        })
      ),
    })
  );
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const id = created.article.id;
  assert.equal(created.article.status, "published");
  assert.equal(
    created.article.attestations.attestedBy,
    "shared-admin (passcode-authenticated)"
  );
  assert.ok(created.article.attestations.contentHash);

  // Substantive edit to published article without fresh attestations -> 422
  const stalePatchRes = await adminPatchArticle(
    new Request(`http://localhost/api/admin/articles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Global Regulators Revise Cross-Border Grid Standards After Summit",
        status: "published",
      }),
    }),
    { params: Promise.resolve({ id }) }
  );
  assert.equal(stalePatchRes.status, 422);

  // Substantive edit with fresh attestations -> 200 and updated contentHash
  const freshPatchRes = await adminPatchArticle(
    new Request(`http://localhost/api/admin/articles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Global Regulators Revise Cross-Border Grid Standards After Summit",
        status: "published",
        attestations: {
          sourcesVerified: true,
          originalValueConfirmed: true,
          imageRightsConfirmed: true,
          bylineAccurate: true,
        },
      }),
    }),
    { params: Promise.resolve({ id }) }
  );
  assert.equal(freshPatchRes.status, 200);
  const updated = await freshPatchRes.json();
  assert.notEqual(
    updated.article.attestations.contentHash,
    created.article.attestations.contentHash
  );
});

test("route execution: POST /api/admin/session ignores self-declared email for shared passcode", async () => {
  const res = await sessionPost(
    new Request("http://localhost/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        passcode: "test-passcode",
        email: "spoofed-editor@example.com",
      }),
    })
  );
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.authenticated, true);
  assert.equal(json.session.mode, "demo");
  assert.equal(json.session.uid, "shared-admin-passcode");
  assert.equal(json.session.email, "shared-admin (passcode-authenticated)");
});

test("route execution: admin Web Stories review, attestation, and publish workflow", async () => {
  // 1. Create a draft Web Story via agent endpoint
  const agentRes = await webStoriesPost(
    new Request("http://localhost/api/agents/web-stories", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${AGENTS_KEY}`,
      },
      body: JSON.stringify({
        title: "Global Grid Standards Visual Brief",
        coverImage: "https://example.com/grid.jpg",
        slides: [
          { headline: "Slide 1", text: "Point 1", imageUrl: "https://example.com/1.jpg" },
          { headline: "Slide 2", text: "Point 2", imageUrl: "https://example.com/2.jpg" },
          { headline: "Slide 3", text: "Point 3", imageUrl: "https://example.com/3.jpg" },
        ],
      }),
    })
  );
  assert.equal(agentRes.status, 201);
  const { story: draftStory } = await agentRes.json();
  assert.equal(draftStory.status, "draft");

  // 2. Unauthenticated GET /api/admin/web-stories -> 401
  const savedCookie = globalThis.__TEST_SESSION_COOKIE__;
  globalThis.__TEST_SESSION_COOKIE__ = "";
  const unauthRes = await adminWebStoriesGet(new Request("http://localhost/api/admin/web-stories"));
  assert.equal(unauthRes.status, 401);
  globalThis.__TEST_SESSION_COOKIE__ = savedCookie;

  // 3. Authenticated GET /api/admin/web-stories -> 200 with draft story
  const listRes = await adminWebStoriesGet(new Request("http://localhost/api/admin/web-stories"));
  assert.equal(listRes.status, 200);
  const listJson = await listRes.json();
  assert.ok(listJson.stories.some((s) => s.id === draftStory.id));

  // 4. PATCH without attestations -> 422
  const missingAttRes = await adminWebStoryPatch(
    new Request(`http://localhost/api/admin/web-stories/${draftStory.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "published" }),
    }),
    { params: Promise.resolve({ id: draftStory.id }) }
  );
  assert.equal(missingAttRes.status, 422);

  // 5. PATCH with valid literal true attestations -> 200 & published
  const pubRes = await adminWebStoryPatch(
    new Request(`http://localhost/api/admin/web-stories/${draftStory.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "published",
        attestations: {
          sourcesVerified: true,
          originalValueConfirmed: true,
          imageRightsConfirmed: true,
          bylineAccurate: true,
        },
      }),
    }),
    { params: Promise.resolve({ id: draftStory.id }) }
  );
  assert.equal(pubRes.status, 200);
  const pubJson = await pubRes.json();
  assert.equal(pubJson.story.status, "published");
  assert.equal(
    pubJson.story.attestations.attestedBy,
    "shared-admin (passcode-authenticated)"
  );
  assert.ok(pubJson.story.attestations.contentHash);

  // 6. Substantive edit to published Web Story without fresh attestations -> 422
  const staleRes = await adminWebStoryPatch(
    new Request(`http://localhost/api/admin/web-stories/${draftStory.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Updated Web Story Headline Without Re-Attesting",
        status: "published",
      }),
    }),
    { params: Promise.resolve({ id: draftStory.id }) }
  );
  assert.equal(staleRes.status, 422);
});

test("UI components: PostEditor, AdminDashboardClient, and WebStoriesAdminClient enforce review & attestations", () => {
  const postEditor = fs.readFileSync(
    path.join(ROOT, "src/components/admin/PostEditor.tsx"),
    "utf8"
  );
  const dashboard = fs.readFileSync(
    path.join(ROOT, "src/components/admin/AdminDashboardClient.tsx"),
    "utf8"
  );
  const wsClient = fs.readFileSync(
    path.join(ROOT, "src/components/admin/WebStoriesAdminClient.tsx"),
    "utf8"
  );

  for (const ui of [postEditor, wsClient]) {
    assert.ok(ui.includes("sourcesVerified"));
    assert.ok(ui.includes("originalValueConfirmed"));
    assert.ok(ui.includes("imageRightsConfirmed"));
    assert.ok(ui.includes("bylineAccurate"));
    assert.ok(ui.includes("not automated proof of truth or AdSense approval"));
    assert.ok(ui.includes("!allAttested"));
  }

  assert.equal(dashboard.includes("handlePublishNow"), false);
  assert.ok(dashboard.includes("Review &amp; Publish"));
});
