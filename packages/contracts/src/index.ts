import { z } from "zod";

export const publisherTypeSchema = z.enum(["community", "organization", "upstream", "tsumu"]);
export type PublisherType = z.infer<typeof publisherTypeSchema>;

export const skillStatusSchema = z.enum([
  "draft",
  "published",
  "deprecated",
  "quarantined",
  "removed",
]);
export type SkillStatus = z.infer<typeof skillStatusSchema>;

export const sourceProviderSchema = z.enum(["skills_sh", "github", "community", "manual", "other"]);
export type SourceProvider = z.infer<typeof sourceProviderSchema>;

export const refTypeSchema = z.enum(["commit", "tag", "branch", "unknown"]);
export type RefType = z.infer<typeof refTypeSchema>;

export const versionKindSchema = z.enum(["semver", "commit", "snapshot", "unknown"]);
export type VersionKind = z.infer<typeof versionKindSchema>;

export const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be lowercase URL-safe slug");

export const namespaceSchema = slugSchema;
export const skillSlugSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be lowercase URL-safe slug");

export const tagSlugSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be lowercase URL-safe tag slug");

export const uuidSchema = z.string().uuid();

export const urlSchema = z
  .string()
  .url()
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }, "URL must use http or https");

export const publisherInputSchema = z.object({
  slug: slugSchema,
  displayName: z.string().min(1).max(120),
  publisherType: publisherTypeSchema,
  homepageUrl: urlSchema.nullable().optional(),
});
export type PublisherInput = z.infer<typeof publisherInputSchema>;

export const sourceInputSchema = z.object({
  provider: sourceProviderSchema,
  sourceUrl: urlSchema,
  repositoryUrl: urlSchema.nullable().optional(),
  directoryPath: z.string().min(1).max(500).nullable().optional(),
  refType: refTypeSchema.default("unknown"),
  refValue: z.string().min(1).max(256).nullable().optional(),
  sourceExternalId: z.string().min(1).max(256).nullable().optional(),
  isPrimary: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type SourceInput = z.infer<typeof sourceInputSchema>;

export const skillMetadataSchema = z.object({
  name: z.string().min(1).max(64),
  description: z.string().min(1).max(1024),
  license: z.string().min(1).max(255).optional(),
  compatibility: z.string().min(1).max(500).optional(),
  metadata: z.record(z.string(), z.string()).optional(),
  allowedTools: z.string().min(1).max(2000).optional(),
});
export type SkillMetadata = z.infer<typeof skillMetadataSchema>;

export const createSkillInputSchema = z.object({
  namespace: namespaceSchema,
  slug: skillSlugSchema,
  metadata: skillMetadataSchema,
  rawFrontmatter: z.record(z.string(), z.unknown()).optional(),
  publisher: publisherInputSchema.optional(),
  publisherId: uuidSchema.optional(),
  tags: z.array(z.string().min(1).max(64)).default([]),
  sources: z.array(sourceInputSchema).min(1),
});
export type CreateSkillInput = z.infer<typeof createSkillInputSchema>;

export const createVersionInputSchema = z
  .object({
    sourceId: uuidSchema.nullable().optional(),
    versionLabel: z.string().min(1).max(100),
    versionKind: versionKindSchema,
    sourceCommitSha: z
      .string()
      .regex(/^[a-f0-9]{7,64}$/i)
      .nullable()
      .optional(),
    contentSha256: z
      .string()
      .regex(/^[a-f0-9]{64}$/i)
      .nullable()
      .optional(),
    isImmutable: z.boolean().default(false),
    releaseNotes: z.string().max(10000).nullable().optional(),
    manifest: z.record(z.string(), z.unknown()).default({}),
  })
  .superRefine((v, ctx) => {
    if (v.versionKind === "commit") {
      if (!v.sourceCommitSha) {
        ctx.addIssue({
          code: "custom",
          path: ["sourceCommitSha"],
          message: "sourceCommitSha is required for commit versions",
        });
      }
    }
    if (v.isImmutable) {
      const immutableByPinnedRef = !!v.sourceCommitSha;
      const immutableBySnapshot = !!v.contentSha256;
      if (!immutableByPinnedRef && !immutableBySnapshot) {
        ctx.addIssue({
          code: "custom",
          path: ["isImmutable"],
          message:
            "Immutable versions must be backed by a pinned commit SHA or verified content hash",
        });
      }
    }
    if (v.sourceCommitSha && !/^[a-f0-9]{7,64}$/i.test(v.sourceCommitSha)) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceCommitSha"],
        message: "Invalid commit SHA format",
      });
    }
  });
export type CreateVersionInput = z.infer<typeof createVersionInputSchema>;

export const createSourceInputSchema = sourceInputSchema;
export type CreateSourceInput = z.infer<typeof createSourceInputSchema>;

export const statusUpdateInputSchema = z.object({
  status: skillStatusSchema,
});
export type StatusUpdateInput = z.infer<typeof statusUpdateInputSchema>;

export const validateSkillInputSchema = z.object({
  content: z.string().min(1),
  directoryName: z.string().min(1).max(255).optional(),
  sourcePath: z.string().min(1).max(1024).optional(),
});
export type ValidateSkillInput = z.infer<typeof validateSkillInputSchema>;

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
  tag: z.union([z.string(), z.array(z.string())]).optional(),
  namespace: z.string().trim().min(1).max(80).optional(),
  source: sourceProviderSchema.optional(),
  license: z.string().trim().min(1).max(255).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).optional(),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; code: string; message: string }>;
    request_id?: string;
  };
}

export interface PageInfo {
  limit: number;
  has_more: boolean;
  next_cursor: string | null;
}

export interface PublicSkillListItem {
  id: string;
  canonical_id: string;
  name: string;
  description: string;
  status: SkillStatus;
  license_declared: string | null;
  compatibility: string | null;
  tags: string[];
  latest_version: {
    version_label: string;
    version_kind: VersionKind;
    is_immutable: boolean;
  } | null;
  primary_source: {
    provider: SourceProvider;
    source_url: string;
    repository_url: string | null;
    directory_path: string | null;
    ref_type: RefType;
    ref_value: string | null;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface PublicSkillListResponse {
  items: PublicSkillListItem[];
  page: PageInfo;
}

export const pageInfoSchema = z.object({
  limit: z.number().int().min(1).max(100),
  has_more: z.boolean(),
  next_cursor: z.string().nullable(),
});

export const publicSkillListResponseSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      canonical_id: z.string(),
      name: z.string(),
      description: z.string(),
      status: skillStatusSchema,
      license_declared: z.string().nullable(),
      compatibility: z.string().nullable(),
      tags: z.array(z.string()),
      latest_version: z
        .object({
          version_label: z.string(),
          version_kind: versionKindSchema,
          is_immutable: z.boolean(),
        })
        .nullable(),
      primary_source: z
        .object({
          provider: sourceProviderSchema,
          source_url: urlSchema,
          repository_url: urlSchema.nullable(),
          directory_path: z.string().nullable(),
          ref_type: refTypeSchema,
          ref_value: z.string().nullable(),
        })
        .nullable(),
      created_at: z.string(),
      updated_at: z.string(),
    }),
  ),
  page: pageInfoSchema,
});

export const publicSkillSourceSchema = z.object({
  id: z.string(),
  provider: sourceProviderSchema,
  source_url: urlSchema,
  repository_url: urlSchema.nullable(),
  directory_path: z.string().nullable(),
  ref_type: refTypeSchema,
  ref_value: z.string().nullable(),
  is_primary: z.boolean(),
  last_seen_at: z.string().nullable(),
  created_at: z.string(),
});
export type PublicSkillSource = z.infer<typeof publicSkillSourceSchema>;

export const publicSkillDetailSchema = z.object({
  id: z.string(),
  canonical_id: z.string(),
  namespace: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  status: skillStatusSchema,
  license_declared: z.string().nullable(),
  compatibility: z.string().nullable(),
  metadata: z.record(z.string(), z.string()),
  allowed_tools: z.string().nullable(),
  raw_frontmatter: z.record(z.string(), z.unknown()).nullable(),
  publisher: z
    .object({
      slug: z.string(),
      display_name: z.string(),
      publisher_type: publisherTypeSchema,
      homepage_url: urlSchema.nullable(),
    })
    .nullable(),
  tags: z.array(z.string()),
  sources: z.array(publicSkillSourceSchema.extend({ is_active: z.boolean() })),
  latest_version: z
    .object({
      version_label: z.string(),
      version_kind: versionKindSchema,
      is_immutable: z.boolean(),
      created_at: z.string(),
    })
    .nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  published_at: z.string().nullable(),
});
export type PublicSkillDetail = z.infer<typeof publicSkillDetailSchema>;
export type PublicSkillDetailSource = PublicSkillDetail["sources"][number];

export const publicSkillDetailResponseSchema = z.object({
  skill: publicSkillDetailSchema,
});

export const publicSkillVersionSchema = z.object({
  id: z.string(),
  version_label: z.string(),
  version_kind: versionKindSchema,
  source_id: z.string().nullable(),
  source_commit_sha: z.string().nullable(),
  content_sha256: z.string().nullable(),
  is_immutable: z.boolean(),
  release_notes: z.string().nullable(),
  manifest: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});
export type PublicSkillVersion = z.infer<typeof publicSkillVersionSchema>;

export const publicSkillVersionsResponseSchema = z.object({
  items: z.array(publicSkillVersionSchema),
});

export const publicSkillSourcesResponseSchema = z.object({
  items: z.array(publicSkillSourceSchema),
});

export const tagSummarySchema = z.object({
  slug: tagSlugSchema,
  label: z.string(),
  skill_count: z.number().int().nonnegative(),
});
export type TagSummary = z.infer<typeof tagSummarySchema>;

export const tagListResponseSchema = z.object({
  items: z.array(tagSummarySchema),
});
