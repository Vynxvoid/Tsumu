# Tsumu Phase 1 Architecture

## Scope

Phase 1 implements the **central registry foundation** and the reusable **Agent Skills format** library only.

Implemented:

- `packages/skill-format`: parse/validate `SKILL.md` (safe, data-only).
- `packages/contracts`: shared Zod schemas/types.
- `packages/db`: PostgreSQL schema, SQL migrations, Drizzle client, seed.
- `packages/domain`: framework-independent registry business logic.
- `apps/api`: Next.js Route Handlers API (public + admin) with OpenAPI docs.

Not implemented (Phase 2+): crawler/skills.sh ingestion, GitHub integration, community auth/accounts, frontend marketplace, local SQLite library, CLI product, MCP server, agent adapters, embeddings/vector DB, script execution/sandboxing, payments/reviews.

## Component diagram

```text
Developer / API client
        |
        v
Next.js Route Handlers (apps/api)
  - /health/*  /v1/*  /docs
  - Zod validation, admin key auth, CORS allowlist, rate limit, body limit
        |
        v
Domain services (packages/domain)
  - register / source / version / status / search / read
  - status transition rules, idempotency/conflict rules
        |
   +----+-------------------+
   |                        |
   v                        v
Skill format (packages/skill-format)   DB layer (packages/db)
- parse SKILL.md frontmatter            - Drizzle schema/client
- validate fields/diagnostics           - SQL migrations
- no fetch, no execution                - PostgreSQL
```

## Public registry vs future local library

- **Central registry (this phase)** stores public catalog metadata: publishers, canonical skills, source references, versions, tags.
- **User personal library (future)** will be local-first (SQLite) and store user selections/references/caches. It is intentionally not modeled in Phase 1 (no `user_library` tables).

## Data model

- `publishers`: attribution identity (not user auth).
- `skills`: canonical identity (`namespace` + `slug` => `canonical_id`), Agent Skills metadata, status, publisher.
- `skill_sources`: discovery/source references per skill (provider, source URL, optional repo/path/ref). Multiple sources per skill allowed.
- `skill_versions`: version records per skill/source (semver/commit/snapshot/unknown), immutability flag.
- `tags` + `skill_tags`: normalized tags.

Key rules:

- Public visibility only for `published`/`deprecated` (deprecated flagged, not promoted).
- `draft`/`quarantined`/`removed` never returned by public endpoints.
- Mutable refs (e.g. branch) are not marked immutable.
- Registration is idempotent when the same canonical skill + same source identity is submitted again; conflicting canonical+different source returns 409.
- No duplicate source identity per skill.

## Request flows

### Public search

`GET /v1/skills` -> validate query (Zod) -> `RegistryService.searchSkills()` -> PostgreSQL FTS (`websearch_to_tsquery` + `ts_rank_cd`) + filters/tags -> hydrate latest version/primary source/tags -> cursor-paginated JSON.

### Admin registration

`POST /v1/admin/skills` (Bearer key) -> body size + Zod validation -> domain `registerSkill()` transaction -> upsert publisher/tags, insert skill (draft), insert sources -> 201 (or 200 idempotent existing).

## Stack decision / deviation note

The Phase 1 brief contained an internal inconsistency (most sections specified Fastify; step 8/tail references named Next.js Route Handlers). **This implementation uses Next.js App Router Route Handlers** per explicit instruction during execution. The contracts/domain/db/skill-format packages remain framework-independent so the transport can be swapped later if needed.

Other noted deviation: the local environment provides Node v24 (Active LTS fallback) rather than Node 26; `engines` allows Node >=24 and behavior is compatible.
