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
