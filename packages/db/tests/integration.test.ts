import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../src/client.js";
import { publishers, skillSources, skillTags, skillVersions, skills, tags } from "../src/schema.js";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";

const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(!databaseUrl)("db integration", () => {
  const { db, client } = createDb(databaseUrl!);

  beforeAll(async () => {
    // Ensure clean slate for the specific test namespace
    await db.execute(sql`DELETE FROM skills WHERE namespace = 'dbtest'`);
    await db.execute(sql`DELETE FROM publishers WHERE slug = 'dbtest-publisher'`);
    await db.execute(sql`DELETE FROM tags WHERE slug IN ('dbtest-tag-a','dbtest-tag-b')`);
  });

  afterAll(async () => {
    await db.execute(sql`DELETE FROM skills WHERE namespace = 'dbtest'`);
    await db.execute(sql`DELETE FROM publishers WHERE slug = 'dbtest-publisher'`);
    await db.execute(sql`DELETE FROM tags WHERE slug IN ('dbtest-tag-a','dbtest-tag-b')`);
    await client.end({ timeout: 5 });
  });

  it("creates publisher, skill, source, version, tags and enforces visibility rules", async () => {
    const [publisher] = await db
      .insert(publishers)
      .values({ slug: "dbtest-publisher", displayName: "DB Test", publisherType: "community" })
      .returning();
    expect(publisher.id).toBeTruthy();

    const [skill] = await db
      .insert(skills)
      .values({
        namespace: "dbtest",
        slug: "alpha-skill",
        canonicalId: "dbtest/alpha-skill",
        name: "alpha-skill",
        description: "Alpha skill for db tests",
        status: "draft",
        publisherId: publisher.id,
        metadata: {},
      })
      .returning();

    const [source] = await db
      .insert(skillSources)
      .values({
        skillId: skill.id,
        provider: "github",
        sourceUrl:
          "https://github.com/example/repo/tree/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/skills/alpha-skill",
        repositoryUrl: "https://github.com/example/repo",
        directoryPath: "skills/alpha-skill",
        refType: "commit",
        refValue: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        isPrimary: true,
        isActive: true,
      })
      .returning();

    await db.insert(skillVersions).values({
      skillId: skill.id,
      sourceId: source.id,
      versionLabel: "1.0.0",
      versionKind: "semver",
      sourceCommitSha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      isImmutable: true,
      manifest: {},
    });

    const [t1] = await db
      .insert(tags)
      .values({ slug: "dbtest-tag-a", label: "DBTest A" })
      .returning();
    const [t2] = await db
      .insert(tags)
      .values({ slug: "dbtest-tag-b", label: "DBTest B" })
      .returning();
    await db.insert(skillTags).values([
      { skillId: skill.id, tagId: t1.id },
      { skillId: skill.id, tagId: t2.id },
    ]);

    // unique canonical id
    await expect(
      db.insert(skills).values({
        namespace: "dbtest",
        slug: "alpha-skill-dup",
        canonicalId: "dbtest/alpha-skill",
        name: "alpha-skill-dup",
        description: "dup",
        status: "draft",
        metadata: {},
      }),
    ).rejects.toThrow();

    // duplicate source identity prevented
    await expect(
      db.insert(skillSources).values({
        skillId: skill.id,
        provider: "github",
        sourceUrl:
          "https://github.com/example/repo/tree/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/skills/alpha-skill",
        repositoryUrl: "https://github.com/example/repo",
        directoryPath: "skills/alpha-skill",
        refType: "commit",
        refValue: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        isPrimary: false,
        isActive: true,
      }),
    ).rejects.toThrow();

    // multi source allowed
    const [source2] = await db
      .insert(skillSources)
      .values({
        skillId: skill.id,
        provider: "skills_sh",
        sourceUrl: "https://skills.sh/example/alpha-skill",
        repositoryUrl: "https://github.com/example/repo",
        directoryPath: "skills/alpha-skill",
        refType: "commit",
        refValue: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        isPrimary: false,
        isActive: true,
      })
      .returning();
    expect(source2.id).toBeTruthy();

    // multi version allowed
    const [v2] = await db
      .insert(skillVersions)
      .values({
        skillId: skill.id,
        sourceId: source2.id,
        versionLabel: "git:aaaaaaa",
        versionKind: "commit",
        sourceCommitSha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        isImmutable: true,
        manifest: {},
      })
      .returning();
    expect(v2.id).toBeTruthy();

    // publish
    await db
      .update(skills)
      .set({ status: "published", publishedAt: new Date() })
      .where(eq(skills.id, skill.id));
    const pub = await db.select().from(skills).where(eq(skills.id, skill.id));
    expect(pub[0].status).toBe("published");
  });

  it("enforces FK constraint on source.skill_id", async () => {
    await expect(
      db.insert(skillSources).values({
        skillId: randomUUID(),
        provider: "manual",
        sourceUrl: "https://example.com/nope",
        isPrimary: true,
        isActive: true,
        refType: "unknown",
      }),
    ).rejects.toThrow();
  });
});
