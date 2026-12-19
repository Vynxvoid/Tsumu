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
    "/health/live": {
      get: {
        tags: ["health"],
        summary: "Liveness probe",
        responses: { "200": { description: "OK" } },
      },
    },
    "/health/ready": {
      get: {
        tags: ["health"],
        summary: "Readiness probe (DB)",
        responses: { "200": { description: "Ready" }, "503": { description: "DB unavailable" } },
      },
    },
    "/v1/skills": {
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
            schema: {
              type: "string",
              enum: ["skills_sh", "github", "community", "manual", "other"],
            },
          },
          { name: "license", in: "query", schema: { type: "string" } },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          },
          { name: "cursor", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Search results" } },
      },
    },
    "/v1/skills/{namespace}/{slug}": {
      get: {
        tags: ["public"],
        summary: "Get skill detail",
        parameters: [
          { name: "namespace", in: "path", required: true, schema: { type: "string" } },
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Skill" }, "404": { description: "Not found" } },
      },
    },
    "/v1/skills/{namespace}/{slug}/versions": {
      get: {
        tags: ["public"],
        summary: "List skill versions",
        parameters: [
          { name: "namespace", in: "path", required: true, schema: { type: "string" } },
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Versions" } },
      },
    },
    "/v1/skills/{namespace}/{slug}/sources": {
      get: {
        tags: ["public"],
        summary: "List skill sources",
        parameters: [
          { name: "namespace", in: "path", required: true, schema: { type: "string" } },
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Sources" } },
      },
    },
    "/v1/tags": {
      get: {
        tags: ["public"],
        summary: "List tags",
        responses: { "200": { description: "Tags" } },
      },
    },
    "/v1/admin/skills": {
      post: {
        tags: ["admin"],
        summary: "Register skill",
        security: [{ bearerAuth: [] }],
        responses: {
          "201": { description: "Created" },
          "200": { description: "Idempotent existing" },
          "401": { description: "Unauthorized" },
          "409": { description: "Conflict" },
        },
      },
    },
    "/v1/admin/skills/{skillId}/sources": {
      post: {
        tags: ["admin"],
        summary: "Add source",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "skillId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: { "201": { description: "Created" } },
      },
    },
    "/v1/admin/skills/{skillId}/versions": {
      post: {
        tags: ["admin"],
        summary: "Add version",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "skillId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: { "201": { description: "Created" } },
      },
    },
    "/v1/admin/skills/{skillId}/status": {
      patch: {
        tags: ["admin"],
        summary: "Update status",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: "skillId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: { "200": { description: "Updated" } },
      },
    },
    "/v1/admin/skills/validate": {
      post: {
        tags: ["admin"],
        summary: "Validate SKILL.md content",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Validation result" } },
      },
    },
  },
} as const;
