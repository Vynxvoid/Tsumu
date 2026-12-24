import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import {
  createSkillInputSchema,
  createSourceInputSchema,
  createVersionInputSchema,
  publisherInputSchema,
  statusUpdateInputSchema,
  type CreateSkillInput,
  type PublicSkillListResponse,
  type SkillStatus,
} from "@tsumu/contracts";
import {
  type Db,
  publishers,
  skillSources,
  skillTags,
  skillVersions,
  skills,
  tags,
} from "@tsumu/db";

export class DomainError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Array<{ field?: string; code: string; message: string }>,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export function notFound(message = "Resource not found"): DomainError {
  return new DomainError(404, "NOT_FOUND", message);
}

function conflict(message: string, details?: DomainError["details"]): DomainError {
  return new DomainError(409, "CONFLICT", message, details);
}

function badRequest(message: string, details?: DomainError["details"]): DomainError {
  return new DomainError(400, "BAD_REQUEST", message, details);
}

function unprocessable(message: string, details?: DomainError["details"]): DomainError {
  return new DomainError(422, "UNPROCESSABLE_ENTITY", message, details);
}

function normalizeTagSlug(input: string): { slug: string; label: string } {
  const slug = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  if (!slug) {
    throw badRequest(`Invalid tag: "${input}"`);
  }
  const label = input.trim().slice(0, 80) || slug;
  return { slug, label };
}

function normalizeSourceIdentity(source: {
  sourceUrl: string;
  directoryPath?: string | null | undefined;
  refValue?: string | null | undefined;
}) {
  return {
    sourceUrl: source.sourceUrl.trim(),
    directoryPath: source.directoryPath?.trim() || null,
    refValue: source.refValue?.trim() || null,
  };
}

type CursorPayload = {
  sort: string;
  createdAt: string;
  id: string;
  orderAt?: string;
};

function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeCursor(cursor: string): CursorPayload {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as unknown;
    if (!parsed || typeof parsed !== "object") throw new Error("bad");
    const p = parsed as Record<string, unknown>;
    if (typeof p.createdAt !== "string" || typeof p.id !== "string" || typeof p.sort !== "string")
      throw new Error("bad");
    if (p.orderAt !== undefined && typeof p.orderAt !== "string") throw new Error("bad");
    return {
      sort: p.sort,
      createdAt: p.createdAt,
      id: p.id,
      ...(typeof p.orderAt === "string" ? { orderAt: p.orderAt } : {}),
    };
  } catch {
    throw badRequest("Invalid cursor", [
      { field: "cursor", code: "INVALID_CURSOR", message: "Cursor is malformed" },
    ]);
  }
}

function isPgUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23505";
}

const ALLOWED_TRANSITIONS: Record<SkillStatus, SkillStatus[]> = {
  draft: ["published", "quarantined", "removed"],
  published: ["deprecated", "quarantined", "removed", "draft"],
  deprecated: ["published", "quarantined", "removed"],
  quarantined: ["draft", "removed"],
  removed: ["draft"],
};

export class RegistryService {
  constructor(private db: Db) {}

  async createPublisher(input: unknown) {
    const parsed = publisherInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError(
        400,
        "VALIDATION_ERROR",
        "Invalid publisher input",
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          code: "INVALID_FIELD",
          message: i.message,
        })),
      );
    }
    const [row] = await this.db
      .insert(publishers)
      .values({
        slug: parsed.data.slug,
        displayName: parsed.data.displayName,
        publisherType: parsed.data.publisherType,
        homepageUrl: parsed.data.homepageUrl ?? null,
      })
      .onConflictDoUpdate({
        target: publishers.slug,
        set: { displayName: parsed.data.displayName, updatedAt: new Date() },
      })
      .returning();
    return row!;
  }

  async registerSkill(input: unknown) {
    const parsed = createSkillInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError(
        400,
        "VALIDATION_ERROR",
        "The request contains invalid fields.",
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          code: "INVALID_FIELD",
          message: i.message,
        })),
      );
    }
    const data: CreateSkillInput = parsed.data;

    if (data.metadata.name !== data.slug) {
      throw unprocessable("Skill slug must match metadata.name", [
        { field: "slug", code: "NAME_SLUG_MISMATCH", message: "slug must equal metadata.name" },
      ]);
    }
    const canonicalId = `${data.namespace}/${data.slug}`;

    const existingSkill = await this.db
      .select()
      .from(skills)
      .where(eq(skills.canonicalId, canonicalId))
      .limit(1);
    if (existingSkill[0]) {
      const existingSources = await this.db
        .select()
        .from(skillSources)
        .where(eq(skillSources.skillId, existingSkill[0].id));
      const incoming = data.sources[0]!;
      const norm = normalizeSourceIdentity(incoming);
      const match = existingSources.find(
        (s) =>
          s.provider === incoming.provider &&
          s.sourceUrl === norm.sourceUrl &&
          (s.directoryPath ?? null) === norm.directoryPath &&
          (s.refValue ?? null) === norm.refValue,
      );
      if (match) {
        return { skill: existingSkill[0], created: false as const };
      }
      throw conflict("A skill with this canonical identity already exists", [
        {
          field: "canonical_id",
          code: "DUPLICATE_CANONICAL_ID",
          message: `${canonicalId} already exists`,
        },
      ]);
    }

    try {
      return await this.db.transaction(async (tx) => {
        let publisherId: string | null = data.publisherId ?? null;
        if (!publisherId && data.publisher) {
          const [p] = await tx
            .insert(publishers)
            .values({
              slug: data.publisher.slug,
              displayName: data.publisher.displayName,
              publisherType: data.publisher.publisherType,
              homepageUrl: data.publisher.homepageUrl ?? null,
            })
            .onConflictDoUpdate({
              target: publishers.slug,
              set: { displayName: data.publisher.displayName, updatedAt: new Date() },
            })
            .returning();
          publisherId = p!.id;
        }
        if (publisherId) {
          const p = await tx
            .select({ id: publishers.id })
            .from(publishers)
            .where(eq(publishers.id, publisherId))
            .limit(1);
          if (!p[0])
            throw badRequest("publisherId does not exist", [
              { field: "publisherId", code: "INVALID_PUBLISHER", message: "Publisher not found" },
            ]);
        }

        const [skill] = await tx
          .insert(skills)
          .values({
            namespace: data.namespace,
            slug: data.slug,
            canonicalId,
            name: data.metadata.name,
            description: data.metadata.description,
            licenseDeclared: data.metadata.license ?? null,
            compatibility: data.metadata.compatibility ?? null,
            metadata: (data.metadata.metadata ?? {}) as Record<string, string>,
            allowedTools: data.metadata.allowedTools ?? null,
            rawFrontmatter: (data.rawFrontmatter ??
              (data.metadata as unknown as Record<string, unknown>)) as Record<string, unknown>,
            status: "draft",
            publisherId,
          })
          .returning();

        const normalizedTags = [
          ...new Map(
            data.tags.map((t) => {
              const n = normalizeTagSlug(t);
              return [n.slug, n] as const;
            }),
          ).values(),
        ];

        for (const t of normalizedTags) {
          const [tagRow] = await tx
            .insert(tags)
            .values({ slug: t.slug, label: t.label })
            .onConflictDoUpdate({ target: tags.slug, set: { label: t.label } })
            .returning();
          await tx
            .insert(skillTags)
            .values({ skillId: skill!.id, tagId: tagRow!.id })
            .onConflictDoNothing();
        }

        let hasPrimary = false;
        const createdSources: Array<typeof skillSources.$inferSelect> = [];
        for (const s of data.sources) {
          const norm = normalizeSourceIdentity(s);
          const isPrimary = s.isPrimary ?? false;
          if (isPrimary) {
            if (hasPrimary)
              throw badRequest("Only one source may be primary", [
                {
                  field: "sources",
                  code: "MULTIPLE_PRIMARY_SOURCES",
                  message: "Only one source can be primary",
                },
              ]);
            hasPrimary = true;
          }
          const [src] = await tx
            .insert(skillSources)
            .values({
              skillId: skill!.id,
              provider: s.provider,
              sourceUrl: norm.sourceUrl,
              repositoryUrl: s.repositoryUrl ?? null,
              directoryPath: norm.directoryPath,
              refType: s.refType,
              refValue: norm.refValue,
              sourceExternalId: s.sourceExternalId ?? null,
              isPrimary,
              isActive: s.isActive ?? true,
            })
            .returning();
          createdSources.push(src!);
        }
        if (!hasPrimary && createdSources[0]) {
          await tx
            .update(skillSources)
            .set({ isPrimary: true, updatedAt: new Date() })
            .where(eq(skillSources.id, createdSources[0].id));
          createdSources[0].isPrimary = true;
        }

        return { skill: skill!, sources: createdSources, created: true as const };
      });
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        // Race/idempotency fallback
        const existing = await this.db
          .select()
          .from(skills)
          .where(eq(skills.canonicalId, canonicalId))
          .limit(1);
        if (existing[0]) {
          throw conflict("A skill with this canonical identity already exists", [
            {
              field: "canonical_id",
              code: "DUPLICATE_CANONICAL_ID",
              message: `${canonicalId} already exists`,
            },
          ]);
        }
        throw conflict("Duplicate record", [
          { code: "DUPLICATE", message: "A conflicting record already exists" },
        ]);
      }
      throw err;
    }
  }

  async addSource(skillId: string, input: unknown) {
    const parsed = createSourceInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError(
        400,
        "VALIDATION_ERROR",
        "Invalid source input",
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          code: "INVALID_FIELD",
          message: i.message,
        })),
      );
    }
    const skill = await this.getSkillById(skillId);
    if (!skill) throw notFound("Skill not found");
    const s = parsed.data;
    const norm = normalizeSourceIdentity(s);

    try {
      return await this.db.transaction(async (tx) => {
        const existing = await tx
          .select()
          .from(skillSources)
          .where(eq(skillSources.skillId, skillId));
        const dup = existing.find(
          (r) =>
            r.provider === s.provider &&
            r.sourceUrl === norm.sourceUrl &&
            (r.directoryPath ?? null) === norm.directoryPath &&
            (r.refValue ?? null) === norm.refValue,
        );
        if (dup) {
          throw conflict("Source already exists for this skill", [
            {
              field: "sourceUrl",
              code: "DUPLICATE_SOURCE",
              message: "An identical source reference already exists",
            },
          ]);
        }
        if (s.isPrimary) {
          const hasPrimary = existing.some((r) => r.isPrimary);
          if (hasPrimary) {
            await tx
              .update(skillSources)
              .set({ isPrimary: false, updatedAt: new Date() })
              .where(and(eq(skillSources.skillId, skillId), eq(skillSources.isPrimary, true)));
          }
        }
        const [src] = await tx
          .insert(skillSources)
          .values({
            skillId,
            provider: s.provider,
            sourceUrl: norm.sourceUrl,
            repositoryUrl: s.repositoryUrl ?? null,
            directoryPath: norm.directoryPath,
            refType: s.refType,
            refValue: norm.refValue,
            sourceExternalId: s.sourceExternalId ?? null,
            isPrimary: s.isPrimary ?? false,
            isActive: s.isActive ?? true,
          })
          .returning();

        const after = await tx
          .select({ id: skillSources.id, isPrimary: skillSources.isPrimary })
          .from(skillSources)
          .where(eq(skillSources.skillId, skillId));
        if (src && !after.some((r) => r.isPrimary)) {
          await tx
            .update(skillSources)
            .set({ isPrimary: true, updatedAt: new Date() })
            .where(eq(skillSources.id, src.id));
          (src as { isPrimary: boolean }).isPrimary = true;
        }
        return src!;
      });
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw conflict("Source already exists for this skill", [
          {
            field: "sourceUrl",
            code: "DUPLICATE_SOURCE",
            message: "An identical source reference already exists",
          },
        ]);
      }
      throw err;
    }
  }

  async addVersion(skillId: string, input: unknown) {
    const parsed = createVersionInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError(
        400,
        "VALIDATION_ERROR",
        "Invalid version input",
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          code: "INVALID_FIELD",
          message: i.message,
        })),
      );
    }
    const skill = await this.getSkillById(skillId);
    if (!skill) throw notFound("Skill not found");
    const v = parsed.data;

    if (v.sourceId) {
      const src = await this.db
        .select()
        .from(skillSources)
        .where(and(eq(skillSources.id, v.sourceId), eq(skillSources.skillId, skillId)))
        .limit(1);
      if (!src[0])
        throw badRequest("sourceId does not belong to this skill", [
          { field: "sourceId", code: "INVALID_SOURCE", message: "Source not found for skill" },
        ]);
      if (
        v.versionKind === "commit" &&
        src[0].refType === "commit" &&
        src[0].refValue &&
        v.sourceCommitSha &&
        src[0].refValue.toLowerCase() !== v.sourceCommitSha.toLowerCase()
      ) {
        throw unprocessable("Version commit SHA does not match source refValue", [
          {
            field: "sourceCommitSha",
            code: "SOURCE_REF_MISMATCH",
            message: "sourceCommitSha must match the source refValue when source is a commit ref",
          },
        ]);
      }
    }

    if (v.versionKind === "commit" && !v.sourceCommitSha) {
      throw unprocessable("Commit versions require sourceCommitSha", [
        {
          field: "sourceCommitSha",
          code: "MISSING_COMMIT_SHA",
          message: "sourceCommitSha is required",
        },
      ]);
    }

    try {
      const [row] = await this.db
        .insert(skillVersions)
        .values({
          skillId,
          sourceId: v.sourceId ?? null,
          versionLabel: v.versionLabel,
          versionKind: v.versionKind,
          sourceCommitSha: v.sourceCommitSha ?? null,
          contentSha256: v.contentSha256 ?? null,
          isImmutable: v.isImmutable,
          releaseNotes: v.releaseNotes ?? null,
          manifest: (v.manifest ?? {}) as Record<string, unknown>,
        })
        .returning();
      return row!;
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw conflict("Version already exists for this skill", [
          {
            field: "versionLabel",
            code: "DUPLICATE_VERSION",
            message: "versionLabel must be unique per skill",
          },
        ]);
      }
      throw err;
    }
  }

  async updateStatus(skillId: string, input: unknown) {
    const parsed = statusUpdateInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError(
        400,
        "VALIDATION_ERROR",
        "Invalid status input",
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          code: "INVALID_FIELD",
          message: i.message,
        })),
      );
    }
    const skill = await this.getSkillById(skillId);
    if (!skill) throw notFound("Skill not found");
    const next = parsed.data.status;
    const current = skill.status as SkillStatus;
    if (current === next) return skill;
    const allowed = ALLOWED_TRANSITIONS[current] ?? [];
    if (!allowed.includes(next)) {
      throw new DomainError(
        409,
        "INVALID_STATUS_TRANSITION",
        `Cannot transition skill from ${current} to ${next}`,
        [
          {
            field: "status",
            code: "INVALID_STATUS_TRANSITION",
            message: `Allowed from ${current}: ${allowed.join(", ") || "(none)"}`,
          },
        ],
      );
    }
    const [updated] = await this.db
      .update(skills)
      .set({
        status: next,
        updatedAt: new Date(),
        publishedAt: next === "published" ? new Date() : skill.publishedAt,
      })
      .where(eq(skills.id, skillId))
      .returning();
    return updated!;
  }

  async getSkillById(id: string) {
    const rows = await this.db.select().from(skills).where(eq(skills.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async getPublicSkill(namespace: string, slug: string) {
    const skill = await this.getPublicSkillRow(namespace, slug);
    return this.hydrateSkill(skill);
  }

  async getPublicSkillSources(namespace: string, slug: string) {
    const skill = await this.getPublicSkillRow(namespace, slug);
    const rows = await this.db
      .select()
      .from(skillSources)
      .where(and(eq(skillSources.skillId, skill.id), eq(skillSources.isActive, true)))
      .orderBy(desc(skillSources.isPrimary), desc(skillSources.createdAt));
    return rows.map((s) => ({
      id: s.id,
      provider: s.provider,
      source_url: s.sourceUrl,
      repository_url: s.repositoryUrl,
      directory_path: s.directoryPath,
      ref_type: s.refType,
      ref_value: s.refValue,
      is_primary: s.isPrimary,
      last_seen_at: s.lastSeenAt?.toISOString() ?? null,
      created_at: s.createdAt.toISOString(),
    }));
  }

  async getPublicSkillVersions(namespace: string, slug: string) {
    const skill = await this.getPublicSkillRow(namespace, slug);
    const rows = await this.db
      .select()
      .from(skillVersions)
      .where(eq(skillVersions.skillId, skill.id))
      .orderBy(desc(skillVersions.createdAt), desc(skillVersions.id));
    return rows.map((v) => ({
      id: v.id,
      version_label: v.versionLabel,
      version_kind: v.versionKind,
      source_id: v.sourceId,
      source_commit_sha: v.sourceCommitSha,
      content_sha256: v.contentSha256,
      is_immutable: v.isImmutable,
      release_notes: v.releaseNotes,
      manifest: v.manifest,
      created_at: v.createdAt.toISOString(),
    }));
  }

  private async getPublicSkillRow(namespace: string, slug: string) {
    const canonicalId = `${namespace}/${slug}`;
    const rows = await this.db
      .select()
      .from(skills)
      .where(eq(skills.canonicalId, canonicalId))
      .limit(1);
    const skill = rows[0];
    if (!skill || !["published", "deprecated"].includes(skill.status))
      throw notFound("Skill not found");
    return skill;
  }

  private async hydrateSkill(skill: typeof skills.$inferSelect) {
    const [sourceRows, versionRows, tagRows] = await Promise.all([
      this.db
        .select()
        .from(skillSources)
        .where(and(eq(skillSources.skillId, skill.id), eq(skillSources.isActive, true)))
        .orderBy(desc(skillSources.isPrimary), desc(skillSources.createdAt)),
      this.db
        .select()
        .from(skillVersions)
        .where(eq(skillVersions.skillId, skill.id))
        .orderBy(desc(skillVersions.createdAt))
        .limit(1),
      this.db
        .select({ slug: tags.slug, label: tags.label })
        .from(skillTags)
        .innerJoin(tags, eq(tags.id, skillTags.tagId))
        .where(eq(skillTags.skillId, skill.id))
        .orderBy(tags.slug),
    ]);
    let publisher: {
      slug: string;
      display_name: string;
      publisher_type: string;
      homepage_url: string | null;
    } | null = null;
    if (skill.publisherId) {
      const p = await this.db
        .select()
        .from(publishers)
        .where(eq(publishers.id, skill.publisherId))
        .limit(1);
      if (p[0])
        publisher = {
          slug: p[0].slug,
          display_name: p[0].displayName,
          publisher_type: p[0].publisherType,
          homepage_url: p[0].homepageUrl,
        };
    }
    const latest = versionRows[0];
    return {
      id: skill.id,
      canonical_id: skill.canonicalId,
      namespace: skill.namespace,
      slug: skill.slug,
      name: skill.name,
      description: skill.description,
      status: skill.status,
      license_declared: skill.licenseDeclared,
      compatibility: skill.compatibility,
      metadata: skill.metadata,
      allowed_tools: skill.allowedTools,
      raw_frontmatter: skill.rawFrontmatter,
      publisher,
      tags: tagRows.map((t) => t.slug),
      sources: sourceRows.map((s) => ({
        id: s.id,
        provider: s.provider,
        source_url: s.sourceUrl,
        repository_url: s.repositoryUrl,
        directory_path: s.directoryPath,
        ref_type: s.refType,
        ref_value: s.refValue,
        is_primary: s.isPrimary,
        is_active: s.isActive,
        last_seen_at: s.lastSeenAt?.toISOString() ?? null,
        created_at: s.createdAt.toISOString(),
      })),
      latest_version: latest
        ? {
            version_label: latest.versionLabel,
            version_kind: latest.versionKind,
            is_immutable: latest.isImmutable,
            created_at: latest.createdAt.toISOString(),
          }
        : null,
      created_at: skill.createdAt.toISOString(),
      updated_at: skill.updatedAt.toISOString(),
      published_at: skill.publishedAt?.toISOString() ?? null,
    };
  }

  async listTags() {
    const rows = await this.db.execute(sql`
      SELECT t.slug, t.label, COUNT(s.id)::int AS skill_count
      FROM tags t
      LEFT JOIN skill_tags st ON st.tag_id = t.id
      LEFT JOIN skills s ON s.id = st.skill_id AND s.status IN ('published', 'deprecated')
      GROUP BY t.id, t.slug, t.label
      ORDER BY t.slug ASC
    `);
    return (rows as unknown as Array<{ slug: string; label: string; skill_count: number }>).map(
      (r) => ({
        slug: r.slug,
        label: r.label,
        skill_count: Number(r.skill_count),
      }),
    );
  }

  async searchSkills(query: {
    q?: string;
    tags?: string[];
    namespace?: string;
    source?: string;
    license?: string;
    limit: number;
    cursor?: string;
  }): Promise<PublicSkillListResponse> {
    const limit = Math.min(Math.max(query.limit, 1), 100);
    const conditions: SQL[] = [sql`${skills.status} in ('published', 'deprecated')`];

    if (query.namespace) conditions.push(eq(skills.namespace, query.namespace));
    if (query.license) conditions.push(eq(skills.licenseDeclared, query.license));
    if (query.source) {
      conditions.push(
        sql`exists (select 1 from ${skillSources} ss where ss.skill_id = ${skills.id} and ss.provider = ${query.source} and ss.is_active = true)`,
      );
    }
    if (query.tags && query.tags.length > 0) {
      const wanted = query.tags;
      conditions.push(sql`exists (
        select 1 from ${skillTags} st
        inner join ${tags} t on t.id = st.tag_id
        where st.skill_id = ${skills.id} and t.slug in (${sql.join(
          wanted.map((x) => sql`${x}`),
          sql`, `,
        )})
      )`);
    }

    const hasQuery = !!query.q;
    const tsQuery = query.q ? query.q.trim() : "";
    if (hasQuery) {
      conditions.push(
        sql`to_tsvector('english', coalesce(${skills.name},'') || ' ' || coalesce(${skills.description},'')) @@ websearch_to_tsquery('english', ${tsQuery})`,
      );
    }

    const rankExpr = hasQuery
      ? sql<number>`ts_rank_cd(to_tsvector('english', coalesce(${skills.name},'') || ' ' || coalesce(${skills.description},'')), websearch_to_tsquery('english', ${tsQuery}))`
      : sql<number>`0`;

    if (query.cursor) {
      const c = decodeCursor(query.cursor);
      const cursorCreated = c.createdAt;
      if (hasQuery) {
        const rankNum = Number(c.sort);
        const safeRank = Number.isFinite(rankNum) ? rankNum : 0;
        const cursorOrderAt = c.orderAt ?? cursorCreated;
        conditions.push(sql`(
          (${rankExpr} < ${safeRank})
          OR (${rankExpr} = ${safeRank} AND coalesce(${skills.publishedAt}, ${skills.createdAt}) < ${cursorOrderAt}::timestamptz)
          OR (${rankExpr} = ${safeRank} AND coalesce(${skills.publishedAt}, ${skills.createdAt}) = ${cursorOrderAt}::timestamptz AND ${skills.createdAt} < ${cursorCreated}::timestamptz)
          OR (${rankExpr} = ${safeRank} AND coalesce(${skills.publishedAt}, ${skills.createdAt}) = ${cursorOrderAt}::timestamptz AND ${skills.createdAt} = ${cursorCreated}::timestamptz AND ${skills.id} < ${c.id}::uuid)
        )`);
      } else {
        const cursorDate = c.sort;
        // validate date strings
        if (Number.isNaN(Date.parse(cursorDate)) || Number.isNaN(Date.parse(cursorCreated))) {
          throw badRequest("Invalid cursor", [
            {
              field: "cursor",
              code: "INVALID_CURSOR",
              message: "Cursor contains invalid timestamp",
            },
          ]);
        }
        conditions.push(sql`(
          coalesce(${skills.publishedAt}, ${skills.createdAt}) < ${cursorDate}::timestamptz
          OR (coalesce(${skills.publishedAt}, ${skills.createdAt}) = ${cursorDate}::timestamptz AND ${skills.createdAt} < ${cursorCreated}::timestamptz)
          OR (coalesce(${skills.publishedAt}, ${skills.createdAt}) = ${cursorDate}::timestamptz AND ${skills.createdAt} = ${cursorCreated}::timestamptz AND ${skills.id} < ${c.id}::uuid)
        )`);
      }
    }

    const where = and(...conditions);
    const rows = await this.db
      .select({
        id: skills.id,
        canonicalId: skills.canonicalId,
        name: skills.name,
        description: skills.description,
        status: skills.status,
        licenseDeclared: skills.licenseDeclared,
        compatibility: skills.compatibility,
        createdAt: skills.createdAt,
        updatedAt: skills.updatedAt,
        publishedAt: skills.publishedAt,
        rank: rankExpr,
      })
      .from(skills)
      .where(where)
      .orderBy(
        ...(hasQuery ? [desc(rankExpr)] : []),
        desc(sql`coalesce(${skills.publishedAt}, ${skills.createdAt})`),
        desc(skills.createdAt),
        desc(skills.id),
      )
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const ids = pageRows.map((r) => r.id);

    const [sourceRows, versionRows, tagRows] =
      ids.length === 0
        ? [[], [], []]
        : await Promise.all([
            this.db
              .select()
              .from(skillSources)
              .where(and(inArray(skillSources.skillId, ids), eq(skillSources.isActive, true)))
              .orderBy(desc(skillSources.isPrimary), desc(skillSources.createdAt)),
            this.db
              .select()
              .from(skillVersions)
              .where(inArray(skillVersions.skillId, ids))
              .orderBy(desc(skillVersions.createdAt)),
            this.db
              .select({ skillId: skillTags.skillId, slug: tags.slug })
              .from(skillTags)
              .innerJoin(tags, eq(tags.id, skillTags.tagId))
              .where(inArray(skillTags.skillId, ids))
              .orderBy(tags.slug),
          ]);

    const sourcesBySkill = new Map<string, typeof sourceRows>();
    for (const s of sourceRows) {
      const arr = sourcesBySkill.get(s.skillId) ?? [];
      arr.push(s);
      sourcesBySkill.set(s.skillId, arr);
    }
    const latestBySkill = new Map<string, (typeof versionRows)[number]>();
    for (const v of versionRows) {
      if (!latestBySkill.has(v.skillId)) latestBySkill.set(v.skillId, v);
    }
    const tagsBySkill = new Map<string, string[]>();
    for (const t of tagRows) {
      const arr = tagsBySkill.get(t.skillId) ?? [];
      arr.push(t.slug);
      tagsBySkill.set(t.skillId, arr);
    }

    const items = pageRows.map((r) => {
      const ss = sourcesBySkill.get(r.id) ?? [];
      const primary = ss.find((s) => s.isPrimary) ?? ss[0] ?? null;
      const latest = latestBySkill.get(r.id) ?? null;
      return {
        id: r.id,
        canonical_id: r.canonicalId,
        name: r.name,
        description: r.description,
        status: r.status as SkillStatus,
        license_declared: r.licenseDeclared,
        compatibility: r.compatibility,
        tags: tagsBySkill.get(r.id) ?? [],
        latest_version: latest
          ? {
              version_label: latest.versionLabel,
              version_kind: latest.versionKind,
              is_immutable: latest.isImmutable,
            }
          : null,
        primary_source: primary
          ? {
              provider: primary.provider,
              source_url: primary.sourceUrl,
              repository_url: primary.repositoryUrl,
              directory_path: primary.directoryPath,
              ref_type: primary.refType,
              ref_value: primary.refValue,
            }
          : null,
        created_at: r.createdAt.toISOString(),
        updated_at: r.updatedAt.toISOString(),
      };
    });

    let nextCursor: string | null = null;
    if (hasMore && pageRows.length > 0) {
      const last = pageRows[pageRows.length - 1]!;
      nextCursor = encodeCursor({
        sort: hasQuery ? String(last.rank) : (last.publishedAt ?? last.createdAt).toISOString(),
        createdAt: last.createdAt.toISOString(),
        id: last.id,
        ...(hasQuery ? { orderAt: (last.publishedAt ?? last.createdAt).toISOString() } : {}),
      });
    }

    return { items, page: { limit, has_more: hasMore, next_cursor: nextCursor } };
  }
}
