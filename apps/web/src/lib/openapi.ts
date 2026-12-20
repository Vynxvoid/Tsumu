import { z } from "zod";
import {
  createSkillInputSchema,
  createSourceInputSchema,
  createVersionInputSchema,
  publisherInputSchema,
  publisherTypeSchema,
  refTypeSchema,
  searchQuerySchema,
  skillMetadataSchema,
  skillStatusSchema,
  sourceProviderSchema,
  statusUpdateInputSchema,
  validateSkillInputSchema,
  versionKindSchema,
} from "@tsumu/contracts";

function toSchema(schema: z.ZodType) {
  const json = z.toJSONSchema(schema, { target: "draft-2020-12" }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Tsumu Registry API",
    version: "0.1.0",
    description:
      "Phase 1 central registry API for Agent Skills metadata. Public endpoints expose only published/deprecated skills. Admin endpoints require Bearer API key.",
  },
  servers: [{ url: "/" }],
  tags: [{ name: "health" }, { name: "public" }, { name: "admin" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer" },
    },
    schemas: {
      PublisherType: toSchema(publisherTypeSchema),
      SkillStatus: toSchema(skillStatusSchema),
      SourceProvider: toSchema(sourceProviderSchema),
      RefType: toSchema(refTypeSchema),
      VersionKind: toSchema(versionKindSchema),
      PublisherInput: toSchema(publisherInputSchema),
      SkillMetadata: toSchema(skillMetadataSchema),
      CreateSkillInput: toSchema(createSkillInputSchema),
      CreateSourceInput: toSchema(createSourceInputSchema),
      CreateVersionInput: toSchema(createVersionInputSchema),
      StatusUpdateInput: toSchema(statusUpdateInputSchema),
      ValidateSkillInput: toSchema(validateSkillInputSchema),
      SearchQuery: toSchema(searchQuerySchema),
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string" },
              message: { type: "string" },
              details: { type: "array", items: { type: "object", additionalProperties: true } },
              request_id: { type: "string" },
            },
            required: ["code", "message"],
          },
        },
        required: ["error"],
      },
    },
  },
  paths: {
    "/api/health/live": {
      get: {
        tags: ["health"],
        summary: "Liveness probe",
        responses: { "200": { description: "OK" } },
      },
    },
    "/api/health/ready": {
      get: {
        tags: ["health"],
        summary: "Readiness probe (DB)",
        responses: { "200": { description: "Ready" }, "503": { description: "DB unavailable" } },
      },
    },
    "/api/v1/skills": {
      get: {
        tags: ["public"],
        summary: "Search published skills",
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "tag",
            in: "query",
            schema: { type: "string" },
            description: "Repeatable or comma-separated tag slug(s)",
          },
          { name: "namespace", in: "query", schema: { type: "string" } },
          {
            name: "source",
            in: "query",
            schema: { $ref: "#/components/schemas/SourceProvider" },
          },
          { name: "license", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
          { name: "cursor", in: "query", schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Skill list with cursor pagination" },
          "400": {
            description: "Validation error",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Error" } },
            },
          },
        },
      },
    },
    "/api/v1/skills/{namespace}/{slug}": {
      get: {
        tags: ["public"],
        summary: "Get public skill detail",
        parameters: [
          { name: "namespace", in: "path", required: true, schema: { type: "string" } },
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Skill detail" },
          "404": {
            description: "Not found",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/Error" } },
            },
          },
        },
      },
    },
    "/api/v1/skills/{namespace}/{slug}/versions": {
      get: {
        tags: ["public"],
        summary: "List public skill versions",
        parameters: [
          { name: "namespace", in: "path", required: true, schema: { type: "string" } },
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Version list" },
          "404": { description: "Not found" },
        },
      },
    },
    "/api/v1/skills/{namespace}/{slug}/sources": {
      get: {
        tags: ["public"],
        summary: "List public active skill sources",
        parameters: [
          { name: "namespace", in: "path", required: true, schema: { type: "string" } },
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Source list" },
          "404": { description: "Not found" },
        },
      },
    },
    "/api/v1/tags": {
      get: {
        tags: ["public"],
        summary: "List tags with published skill counts",
        responses: { "200": { description: "Tag list" } },
      },
    },
    "/api/v1/admin/skills": {
      post: {
        tags: ["admin"],
        summary: "Register a skill (defaults to draft)",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateSkillInput" },
            },
          },
        },
        responses: {
          "200": { description: "Idempotent existing record" },
          "201": { description: "Created" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
          "409": { description: "Conflict" },
          "413": { description: "Payload too large" },
          "422": { description: "Semantically invalid metadata" },
          "503": { description: "Admin disabled" },
        },
      },
    },
    "/api/v1/admin/skills/validate": {
      post: {
        tags: ["admin"],
        summary: "Validate SKILL.md content without executing or fetching",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ValidateSkillInput" },
            },
          },
        },
        responses: {
          "200": { description: "Validation diagnostics" },
          "401": { description: "Unauthorized" },
          "413": { description: "Payload too large" },
          "503": { description: "Admin disabled" },
        },
      },
    },
    "/api/v1/admin/skills/{skillId}/versions": {
      post: {
        tags: ["admin"],
        summary: "Create a skill version",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "skillId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateVersionInput" },
            },
          },
        },
        responses: {
          "201": { description: "Version created" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
          "404": { description: "Skill not found" },
          "409": { description: "Duplicate version label" },
        },
      },
    },
    "/api/v1/admin/skills/{skillId}/sources": {
      post: {
        tags: ["admin"],
        summary: "Attach a source reference to a skill",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "skillId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateSourceInput" },
            },
          },
        },
        responses: {
          "201": { description: "Source created" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
          "404": { description: "Skill not found" },
          "409": { description: "Duplicate source identity" },
        },
      },
    },
    "/api/v1/admin/skills/{skillId}/status": {
      patch: {
        tags: ["admin"],
        summary: "Transition skill lifecycle status",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "skillId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/StatusUpdateInput" },
            },
          },
        },
        responses: {
          "200": { description: "Updated skill" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
          "404": { description: "Skill not found" },
          "422": { description: "Invalid lifecycle transition" },
        },
      },
    },
  },
} as const;
