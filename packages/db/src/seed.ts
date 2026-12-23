import { createDb } from "./client.js";
import { publishers, skillSources, skillTags, skillVersions, skills, tags } from "./schema.js";
import { eq } from "drizzle-orm";
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run seed in production");
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  const { db, client } = createDb(databaseUrl);

  console.log(
    "Seeding development data (synthetic fixtures, no third-party SKILL.md content copied)...",
  );

  const [pubGithub] = await db
    .insert(publishers)
    .values({
      slug: "acme-labs",
      displayName: "Acme Labs (fixture)",
      publisherType: "organization",
      homepageUrl: "https://example.com/acme-labs",
    })
    .onConflictDoUpdate({
      target: publishers.slug,
      set: { displayName: "Acme Labs (fixture)", updatedAt: new Date() },
    })
    .returning();

  const [pubSkillsSh] = await db
    .insert(publishers)
    .values({
      slug: "skills-sh-curated",
      displayName: "Skills.sh Curated (fixture)",
      publisherType: "upstream",
      homepageUrl: "https://example.com/skills-sh",
    })
    .onConflictDoUpdate({
      target: publishers.slug,
      set: { displayName: "Skills.sh Curated (fixture)", updatedAt: new Date() },
    })
    .returning();

  const [pubCommunity] = await db
    .insert(publishers)
    .values({
      slug: "community",
      displayName: "Community (fixture)",
      publisherType: "community",
      homepageUrl: null,
    })
    .onConflictDoUpdate({
      target: publishers.slug,
      set: { displayName: "Community (fixture)", updatedAt: new Date() },
    })
    .returning();

  if (!pubGithub || !pubSkillsSh || !pubCommunity) {
    throw new Error("Failed to upsert seed publishers");
  }

  await db
    .insert(tags)
    .values([
      { slug: "nextjs", label: "Next.js" },
      { slug: "react", label: "React" },
      { slug: "frontend", label: "Frontend" },
      { slug: "testing", label: "Testing" },
      { slug: "docs", label: "Docs" },
    ])
    .onConflictDoNothing();

  const allTags = await db.select().from(tags);
  const tagBySlug = new Map(allTags.map((t) => [t.slug, t]));

  async function upsertSkill(input: {
    namespace: string;
    slug: string;
    name: string;
    description: string;
    licenseDeclared: string | null;
    status: "draft" | "published" | "deprecated";
    publisherId: string;
    tags: string[];
    source: {
      provider: "github" | "skills_sh" | "community";
      sourceUrl: string;
      repositoryUrl: string | null;
      directoryPath: string | null;
      refType: "commit" | "tag" | "branch" | "unknown";
      refValue: string | null;
      sourceExternalId?: string | null;
    };
    version: {
      versionLabel: string;
      versionKind: "semver" | "commit" | "snapshot";
      sourceCommitSha?: string | null;
      isImmutable: boolean;
    };
  }) {
    const canonicalId = `${input.namespace}/${input.slug}`;
    const existing = await db
      .select()
      .from(skills)
      .where(eq(skills.canonicalId, canonicalId))
      .limit(1);
    if (existing[0]) {
      console.log(`Skill ${canonicalId} already exists, skipping`);
      return existing[0];
    }
    const [skill] = await db
      .insert(skills)
      .values({
        namespace: input.namespace,
        slug: input.slug,
        canonicalId,
        name: input.name,
        description: input.description,
        licenseDeclared: input.licenseDeclared,
        metadata: {},
        status: input.status,
        publisherId: input.publisherId,
        publishedAt: input.status === "published" ? new Date() : null,
        rawFrontmatter: { name: input.name, description: input.description },
      })
      .returning();
    if (!skill) throw new Error(`Failed to insert skill ${canonicalId}`);

    const [source] = await db
      .insert(skillSources)
      .values({
        skillId: skill.id,
        provider: input.source.provider,
        sourceUrl: input.source.sourceUrl,
        repositoryUrl: input.source.repositoryUrl,
        directoryPath: input.source.directoryPath,
        refType: input.source.refType,
        refValue: input.source.refValue,
        sourceExternalId: input.source.sourceExternalId ?? null,
        isPrimary: true,
        isActive: true,
      })
      .returning();
    if (!source) throw new Error(`Failed to insert source for ${canonicalId}`);

    await db.insert(skillVersions).values({
      skillId: skill.id,
      sourceId: source.id,
      versionLabel: input.version.versionLabel,
      versionKind: input.version.versionKind,
      sourceCommitSha: input.version.sourceCommitSha ?? null,
      isImmutable: input.version.isImmutable,
      manifest: {},
    });

    for (const slug of input.tags) {
      const t = tagBySlug.get(slug);
      if (t) {
        await db.insert(skillTags).values({ skillId: skill.id, tagId: t.id }).onConflictDoNothing();
      }
    }
    console.log(`Seeded ${canonicalId}`);
    return skill;
  }

  await upsertSkill({
    namespace: "acme-labs",
    slug: "nextjs-app-router",
    name: "nextjs-app-router",
    description:
      "Fixture skill metadata for building Next.js App Router applications with clear routing and data patterns.",
    licenseDeclared: "MIT",
    status: "published",
    publisherId: pubGithub.id,
    tags: ["nextjs", "react", "frontend"],
    source: {
      provider: "github",
      sourceUrl:
        "https://github.com/example/tsumu-fixtures/tree/1111111111111111111111111111111111111111/skills/nextjs-app-router",
      repositoryUrl: "https://github.com/example/tsumu-fixtures",
      directoryPath: "skills/nextjs-app-router",
      refType: "commit",
      refValue: "1111111111111111111111111111111111111111",
    },
    version: {
      versionLabel: "1.0.0",
      versionKind: "semver",
      sourceCommitSha: "1111111111111111111111111111111111111111",
      isImmutable: true,
    },
  });

  await upsertSkill({
    namespace: "skills-sh-curated",
    slug: "react-testing-patterns",
    name: "react-testing-patterns",
    description:
      "Fixture skill metadata discovered via a skills.sh listing for React testing patterns.",
    licenseDeclared: "Apache-2.0",
    status: "published",
    publisherId: pubSkillsSh.id,
    tags: ["react", "testing"],
    source: {
      provider: "skills_sh",
      sourceUrl: "https://skills.sh/example/react-testing-patterns",
      repositoryUrl: "https://github.com/example/react-testing-fixture",
      directoryPath: "skills/react-testing-patterns",
      refType: "commit",
      refValue: "2222222222222222222222222222222222222222",
      sourceExternalId: "skills-sh:react-testing-patterns",
    },
    version: {
      versionLabel: "git:2222222",
      versionKind: "commit",
      sourceCommitSha: "2222222222222222222222222222222222222222",
      isImmutable: true,
    },
  });

  await upsertSkill({
    namespace: "community",
    slug: "docs-writer",
    name: "docs-writer",
    description:
      "Fixture community-submitted skill metadata for writing clear technical documentation.",
    licenseDeclared: null,
    status: "published",
    publisherId: pubCommunity.id,
    tags: ["docs"],
    source: {
      provider: "community",
      sourceUrl: "https://example.com/community/docs-writer",
      repositoryUrl: null,
      directoryPath: null,
      refType: "unknown",
      refValue: null,
    },
    version: { versionLabel: "snapshot-2026-01-01", versionKind: "snapshot", isImmutable: false },
  });

  await client.end({ timeout: 5 });
  console.log("Seed complete");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
