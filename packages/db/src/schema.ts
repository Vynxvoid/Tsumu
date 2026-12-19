import { sql } from "drizzle-orm";
import {
  boolean,
  char,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const publisherTypeEnum = pgEnum("publisher_type", [
  "community",
  "organization",
  "upstream",
  "tsumu",
]);

export const skillStatusEnum = pgEnum("skill_status", [
  "draft",
  "published",
  "deprecated",
  "quarantined",
  "removed",
]);

export const sourceProviderEnum = pgEnum("source_provider", [
  "skills_sh",
  "github",
  "community",
  "manual",
  "other",
]);

export const refTypeEnum = pgEnum("ref_type", ["commit", "tag", "branch", "unknown"]);

export const versionKindEnum = pgEnum("version_kind", ["semver", "commit", "snapshot", "unknown"]);

export const publishers = pgTable(
  "publishers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 80 }).notNull(),
    displayName: varchar("display_name", { length: 120 }).notNull(),
    publisherType: publisherTypeEnum("publisher_type").notNull(),
    homepageUrl: text("homepage_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("publishers_slug_uq").on(t.slug)],
);

export const skills = pgTable(
  "skills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    namespace: varchar("namespace", { length: 80 }).notNull(),
    slug: varchar("slug", { length: 64 }).notNull(),
    canonicalId: varchar("canonical_id", { length: 180 }).notNull(),
    name: varchar("name", { length: 64 }).notNull(),
    description: varchar("description", { length: 1024 }).notNull(),
    licenseDeclared: varchar("license_declared", { length: 255 }),
    compatibility: varchar("compatibility", { length: 500 }),
    metadata: jsonb("metadata").$type<Record<string, string>>().notNull().default({}),
    allowedTools: text("allowed_tools"),
    rawFrontmatter: jsonb("raw_frontmatter").$type<Record<string, unknown>>(),
    status: skillStatusEnum("status").notNull().default("draft"),
    publisherId: uuid("publisher_id").references(() => publishers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("skills_namespace_slug_uq").on(t.namespace, t.slug),
    uniqueIndex("skills_canonical_id_uq").on(t.canonicalId),
    index("skills_status_published_at_idx").on(t.status, t.publishedAt),
    index("skills_name_idx").on(t.name),
  ],
);

export const skillSources = pgTable(
  "skill_sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    skillId: uuid("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    provider: sourceProviderEnum("provider").notNull(),
    sourceUrl: text("source_url").notNull(),
    repositoryUrl: text("repository_url"),
    directoryPath: text("directory_path"),
    refType: refTypeEnum("ref_type").notNull().default("unknown"),
    refValue: text("ref_value"),
    sourceExternalId: text("source_external_id"),
    isPrimary: boolean("is_primary").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("skill_sources_skill_id_idx").on(t.skillId),
    index("skill_sources_provider_idx").on(t.provider),
    uniqueIndex("skill_sources_identity_uq").on(
      t.skillId,
      t.provider,
      t.sourceUrl,
      sql`coalesce(${t.directoryPath}, '')`,
      sql`coalesce(${t.refValue}, '')`,
    ),
  ],
);

export const skillVersions = pgTable(
  "skill_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    skillId: uuid("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id").references(() => skillSources.id, { onDelete: "set null" }),
    versionLabel: varchar("version_label", { length: 100 }).notNull(),
    versionKind: versionKindEnum("version_kind").notNull(),
    sourceCommitSha: varchar("source_commit_sha", { length: 64 }),
    contentSha256: char("content_sha256", { length: 64 }),
    isImmutable: boolean("is_immutable").notNull().default(false),
    releaseNotes: text("release_notes"),
    manifest: jsonb("manifest").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("skill_versions_skill_label_uq").on(t.skillId, t.versionLabel),
    index("skill_versions_skill_created_idx").on(t.skillId, t.createdAt),
    index("skill_versions_source_idx").on(t.sourceId),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 64 }).notNull(),
    label: varchar("label", { length: 80 }).notNull(),
  },
  (t) => [uniqueIndex("tags_slug_uq").on(t.slug)],
);

export const skillTags = pgTable(
  "skill_tags",
  {
    skillId: uuid("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.skillId, t.tagId], name: "skill_tags_pk" }),
    index("skill_tags_tag_id_idx").on(t.tagId),
  ],
);

export type PublisherRow = typeof publishers.$inferSelect;
export type SkillRow = typeof skills.$inferSelect;
export type SkillSourceRow = typeof skillSources.$inferSelect;
export type SkillVersionRow = typeof skillVersions.$inferSelect;
export type TagRow = typeof tags.$inferSelect;
