import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { setupTestDb, teardownTestDb, setTestEnv, resetData } from "./helpers";

let ctx: Awaited<ReturnType<typeof setupTestDb>>;

async function loadHandlers() {
  const healthLive = await import("../src/app/api/health/live/route");
  const healthReady = await import("../src/app/api/health/ready/route");
  const skills = await import("../src/app/api/v1/skills/route");
  const skillDetail = await import("../src/app/api/v1/skills/[namespace]/[slug]/route");
  const skillVersions = await import("../src/app/api/v1/skills/[namespace]/[slug]/versions/route");
  const skillSources = await import("../src/app/api/v1/skills/[namespace]/[slug]/sources/route");
  const tags = await import("../src/app/api/v1/tags/route");
  const adminSkills = await import("../src/app/api/v1/admin/skills/route");
  const adminValidate = await import("../src/app/api/v1/admin/skills/validate/route");
  const adminStatus = await import("../src/app/api/v1/admin/skills/[skillId]/status/route");
  const adminVersions = await import("../src/app/api/v1/admin/skills/[skillId]/versions/route");
  const adminSources = await import("../src/app/api/v1/admin/skills/[skillId]/sources/route");
  return {
    healthLive,
    healthReady,
    skills,
    skillDetail,
    skillVersions,
    skillSources,
    tags,
    adminSkills,
    adminValidate,
    adminStatus,
    adminVersions,
    adminSources,
  };
}

function req(url: string, init?: RequestInit) {
  return new Request(url, init);
}

const ADMIN = {
  Authorization: "Bearer test-admin-key-0123456789",
  "content-type": "application/json",
};

const sampleSkill = {
  namespace: "acme",
  slug: "hello-skill",
  metadata: {
    name: "hello-skill",
    description: "A hello world skill for testing search and registry.",
    license: "MIT",
    compatibility: "Node 24+",
    metadata: { category: "testing" },
    allowedTools: "Read Write",
  },
  rawFrontmatter: {
    name: "hello-skill",
    description: "A hello world skill for testing search and registry.",
    license: "MIT",
  },
  publisher: {
    slug: "acme",
    displayName: "Acme",
    publisherType: "organization",
    homepageUrl: "https://example.com/acme",
  },
  tags: ["Testing", "Nextjs"],
  sources: [
    {
      provider: "github",
      sourceUrl:
        "https://github.com/example/repo/tree/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/skills/hello-skill",
      repositoryUrl: "https://github.com/example/repo",
      directoryPath: "skills/hello-skill",
      refType: "commit",
      refValue: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      isPrimary: true,
      isActive: true,
    },
  ],
};

describe("API integration", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? "postgres://tsumu:tsumu_dev_password@localhost:5432/tsumu";
    ctx = await setupTestDb();
    setTestEnv(ctx.testUrl);
  });

  afterAll(async () => {
    const svc = await import("../src/lib/service");
    await svc.closeDbForTests();
    await teardownTestDb(ctx);
  });

  beforeEach(async () => {
    setTestEnv(ctx.testUrl);
    const svc = await import("../src/lib/service");
    await svc.closeDbForTests();
    await resetData(ctx.db);
  });

  it("GET /api/health/live works without DB dependency", async () => {
    const h = await loadHandlers();
    const res = await h.healthLive.GET(req("http://localhost/api/health/live"));
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("ok");
  });

  it("GET /api/health/ready fails cleanly when DB is unavailable", async () => {
    const h = await loadHandlers();
    const svc = await import("../src/lib/service");
    await svc.closeDbForTests();
    process.env.DATABASE_URL = "postgres://tsumu:badpass@127.0.0.1:59999/nope";
    const res = await h.healthReady.GET(req("http://localhost/api/health/ready"));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error.code).toBe("NOT_READY");
    expect(JSON.stringify(body)).not.toContain("badpass");
    expect(JSON.stringify(body)).not.toContain("stack");
    // restore
    await svc.closeDbForTests();
    process.env.DATABASE_URL = ctx.testUrl;
  });

  it("admin endpoints reject missing/incorrect keys and accept valid key", async () => {
    const h = await loadHandlers();
    const noAuth = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify(sampleSkill),
        headers: { "content-type": "application/json" },
      }),
    );
    expect(noAuth.status).toBe(401);

    const badAuth = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify(sampleSkill),
        headers: { ...ADMIN, Authorization: "Bearer wrong" },
      }),
    );
    expect(badAuth.status).toBe(401);

    const ok = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify(sampleSkill),
        headers: ADMIN,
      }),
    );
    expect(ok.status).toBe(201);
    const body = await ok.json();
    expect(body.skill.canonical_id ?? body.skill.canonicalId).toBe("acme/hello-skill");
  });

  it("registers, publishes, searches, and reads skill detail/versions/sources", async () => {
    const h = await loadHandlers();
    const createRes = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify(sampleSkill),
        headers: ADMIN,
      }),
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const skillId = created.skill.id as string;

    // add version
    const vRes = await h.adminVersions.POST(
      req(`http://localhost/api/v1/admin/skills/${skillId}/versions`, {
        method: "POST",
        body: JSON.stringify({
          versionLabel: "1.0.0",
          versionKind: "semver",
          sourceId: created.sources[0].id,
          sourceCommitSha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          isImmutable: true,
        }),
        headers: ADMIN,
      }),
      { params: Promise.resolve({ skillId }) } as any,
    );
    expect(vRes.status).toBe(201);

    // publish
    const pubRes = await h.adminStatus.PATCH(
      req(`http://localhost/api/v1/admin/skills/${skillId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "published" }),
        headers: ADMIN,
      }),
      { params: Promise.resolve({ skillId }) } as any,
    );
    expect(pubRes.status).toBe(200);

    // search
    const searchRes = await h.skills.GET(
      req(
        "http://localhost/api/v1/skills?q=hello&tag=testing&namespace=acme&source=github&license=MIT",
      ),
    );
    expect(searchRes.status).toBe(200);
    const searchBody = await searchRes.json();
    expect(searchBody.items).toHaveLength(1);
    expect(searchBody.items[0].canonical_id).toBe("acme/hello-skill");
    expect(searchBody.items[0].primary_source.provider).toBe("github");
    expect(searchBody.items[0].latest_version.version_label).toBe("1.0.0");

    // detail
    const detailRes = await h.skillDetail.GET(
      req("http://localhost/api/v1/skills/acme/hello-skill"),
      {
        params: Promise.resolve({ namespace: "acme", slug: "hello-skill" }),
      } as any,
    );
    expect(detailRes.status).toBe(200);
    const detail = await detailRes.json();
    expect(detail.skill.name).toBe("hello-skill");
    expect(detail.skill.sources).toHaveLength(1);

    // versions/sources
    const versionsRes = await h.skillVersions.GET(
      req("http://localhost/api/v1/skills/acme/hello-skill/versions"),
      { params: Promise.resolve({ namespace: "acme", slug: "hello-skill" }) } as any,
    );
    const versions = await versionsRes.json();
    expect(versions.items[0].version_label).toBe("1.0.0");

    const sourcesRes = await h.skillSources.GET(
      req("http://localhost/api/v1/skills/acme/hello-skill/sources"),
      { params: Promise.resolve({ namespace: "acme", slug: "hello-skill" }) } as any,
    );
    const sources = await sourcesRes.json();
    expect(sources.items[0].provider).toBe("github");
  });

  it("enforces public visibility, duplicate/idempotency, validation, and pagination", async () => {
    const h = await loadHandlers();
    // create draft
    const createRes = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify(sampleSkill),
        headers: ADMIN,
      }),
    );
    const created = await createRes.json();
    const skillId = created.skill.id as string;

    // draft not visible publicly
    const detailDraft = await h.skillDetail.GET(
      req("http://localhost/api/v1/skills/acme/hello-skill"),
      { params: Promise.resolve({ namespace: "acme", slug: "hello-skill" }) } as any,
    );
    expect(detailDraft.status).toBe(404);

    // invalid payload
    const bad = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify({ nope: true }),
        headers: ADMIN,
      }),
    );
    expect(bad.status).toBe(400);
    const badBody = await bad.json();
    expect(badBody.error.code).toBe("VALIDATION_ERROR");
    expect(badBody.error.request_id).toBeTruthy();

    // idempotent same source
    const dup = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify(sampleSkill),
        headers: ADMIN,
      }),
    );
    expect(dup.status).toBe(200);
    const dupBody = await dup.json();
    expect(dupBody.created).toBe(false);

    // conflicting canonical with different source
    const conflict = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify({
          ...sampleSkill,
          sources: [{ ...sampleSkill.sources[0], sourceUrl: "https://github.com/example/other" }],
        }),
        headers: ADMIN,
      }),
    );
    expect(conflict.status).toBe(409);

    // publish then add second source + duplicate source prevention
    await h.adminStatus.PATCH(
      req(`http://localhost/api/v1/admin/skills/${skillId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "published" }),
        headers: ADMIN,
      }),
      { params: Promise.resolve({ skillId }) } as any,
    );
    const src2 = await h.adminSources.POST(
      req(`http://localhost/api/v1/admin/skills/${skillId}/sources`, {
        method: "POST",
        body: JSON.stringify({
          provider: "skills_sh",
          sourceUrl: "https://skills.sh/example/hello-skill",
          repositoryUrl: "https://github.com/example/repo",
          directoryPath: "skills/hello-skill",
          refType: "commit",
          refValue: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          isPrimary: false,
        }),
        headers: ADMIN,
      }),
      { params: Promise.resolve({ skillId }) } as any,
    );
    expect(src2.status).toBe(201);
    const srcDup = await h.adminSources.POST(
      req(`http://localhost/api/v1/admin/skills/${skillId}/sources`, {
        method: "POST",
        body: JSON.stringify({
          provider: "skills_sh",
          sourceUrl: "https://skills.sh/example/hello-skill",
          repositoryUrl: "https://github.com/example/repo",
          directoryPath: "skills/hello-skill",
          refType: "commit",
          refValue: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          isPrimary: false,
        }),
        headers: ADMIN,
      }),
      { params: Promise.resolve({ skillId }) } as any,
    );
    expect(srcDup.status).toBe(409);

    // create extra skills for pagination
    for (let i = 0; i < 2; i++) {
      const s = {
        ...sampleSkill,
        slug: `hello-skill-${i}`,
        metadata: {
          ...sampleSkill.metadata,
          name: `hello-skill-${i}`,
          description: `Another hello skill ${i}`,
        },
        sources: [
          {
            ...sampleSkill.sources[0],
            sourceUrl: `https://github.com/example/repo/tree/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/skills/hello-skill-${i}`,
            directoryPath: `skills/hello-skill-${i}`,
          },
        ],
      };
      const r = await h.adminSkills.POST(
        req("http://localhost/api/v1/admin/skills", {
          method: "POST",
          body: JSON.stringify(s),
          headers: ADMIN,
        }),
      );
      const b = await r.json();
      await h.adminStatus.PATCH(
        req(`http://localhost/api/v1/admin/skills/${b.skill.id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "published" }),
          headers: ADMIN,
        }),
        { params: Promise.resolve({ skillId: b.skill.id }) } as any,
      );
    }

    const page1 = await (await h.skills.GET(req("http://localhost/api/v1/skills?limit=2"))).json();
    expect(page1.items.length).toBe(2);
    expect(page1.page.has_more).toBe(true);
    expect(page1.page.next_cursor).toBeTruthy();
    const page2 = await (
      await h.skills.GET(
        req(
          `http://localhost/api/v1/skills?limit=2&cursor=${encodeURIComponent(page1.page.next_cursor)}`,
        ),
      )
    ).json();
    expect(page2.items.length).toBe(1);
    const ids = [...page1.items.map((i: any) => i.id), ...page2.items.map((i: any) => i.id)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("paginates ranked queries by publication time without skipping tied ranks", async () => {
    const h = await loadHandlers();
    const slugs = ["cursorcheck-a", "cursorcheck-b", "cursorcheck-c"] as const;
    const ids: Record<string, string> = {};

    for (const slug of slugs) {
      const createRes = await h.adminSkills.POST(
        req("http://localhost/api/v1/admin/skills", {
          method: "POST",
          body: JSON.stringify({
            ...sampleSkill,
            slug,
            metadata: {
              ...sampleSkill.metadata,
              name: slug,
              description: "cursorcheck pagination skill",
            },
            sources: [
              {
                ...sampleSkill.sources[0],
                sourceUrl: `https://github.com/example/repo/tree/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/skills/${slug}`,
                directoryPath: `skills/${slug}`,
              },
            ],
          }),
          headers: ADMIN,
        }),
      );
      const created = await createRes.json();
      ids[slug] = created.skill.id;
      await h.adminStatus.PATCH(
        req(`http://localhost/api/v1/admin/skills/${created.skill.id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "published" }),
          headers: ADMIN,
        }),
        { params: Promise.resolve({ skillId: created.skill.id }) } as any,
      );
    }

    // Order by publishedAt desc: A, B, C. Order by createdAt desc: C, B, A.
    // The old ranked cursor compared against createdAt only and skipped B and C.
    await ctx.db.execute(
      sql`UPDATE skills SET published_at = '2026-01-03T00:00:00Z', created_at = '2026-01-01T00:00:00Z' WHERE id = ${ids["cursorcheck-a"]}`,
    );
    await ctx.db.execute(
      sql`UPDATE skills SET published_at = '2026-01-02T00:00:00Z', created_at = '2026-01-04T00:00:00Z' WHERE id = ${ids["cursorcheck-b"]}`,
    );
    await ctx.db.execute(
      sql`UPDATE skills SET published_at = '2026-01-01T00:00:00Z', created_at = '2026-01-05T00:00:00Z' WHERE id = ${ids["cursorcheck-c"]}`,
    );

    const seen: string[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 4; page += 1) {
      const query = new URL("http://localhost/api/v1/skills");
      query.searchParams.set("q", "pagination");
      query.searchParams.set("limit", "1");
      if (cursor) query.searchParams.set("cursor", cursor);
      const response = await h.skills.GET(req(query.toString()));
      expect(response.status).toBe(200);
      const body = await response.json();
      seen.push(...body.items.map((item: any) => item.canonical_id));
      cursor = body.page.has_more ? body.page.next_cursor : null;
      if (!cursor) break;
    }

    expect(seen).toEqual(["acme/cursorcheck-a", "acme/cursorcheck-b", "acme/cursorcheck-c"]);
  });

  it("validate endpoint returns parser diagnostics and requires admin", async () => {
    const h = await loadHandlers();
    const noAuth = await h.adminValidate.POST(
      req("http://localhost/api/v1/admin/skills/validate", {
        method: "POST",
        body: JSON.stringify({ content: "---\nname: x\ndescription: y\n---\n" }),
        headers: { "content-type": "application/json" },
      }),
    );
    expect(noAuth.status).toBe(401);

    const ok = await h.adminValidate.POST(
      req("http://localhost/api/v1/admin/skills/validate", {
        method: "POST",
        body: JSON.stringify({ content: "---\nname: x\ndescription: y\n---\n" }),
        headers: ADMIN,
      }),
    );
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.valid).toBe(true);
    expect(body.metadata.name).toBe("x");

    const bad = await h.adminValidate.POST(
      req("http://localhost/api/v1/admin/skills/validate", {
        method: "POST",
        body: JSON.stringify({ content: "# no frontmatter" }),
        headers: ADMIN,
      }),
    );
    const badBody = await bad.json();
    expect(badBody.valid).toBe(false);
    expect(badBody.diagnostics.some((d: any) => d.code === "MISSING_FRONTMATTER")).toBe(true);
  });

  it("admin routes return 503 when admin key is not configured", async () => {
    const h = await loadHandlers();
    process.env.TSUMU_ADMIN_API_KEY = "";
    const res = await h.adminSkills.POST(
      req("http://localhost/api/v1/admin/skills", {
        method: "POST",
        body: JSON.stringify(sampleSkill),
        headers: { "content-type": "application/json", Authorization: "Bearer anything" },
      }),
    );
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error.code).toBe("ADMIN_DISABLED");
  });
});
