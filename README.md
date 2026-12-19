# Tsumu (Phase 1)

Tsumu is a free, open-source, local-first Agent Skills ecosystem.

This repository currently implements **Phase 1 only**: the central registry foundation and a reusable Agent Skills `SKILL.md` parser/validator.

## Phase 1 scope

Implemented:

- `packages/skill-format`: safe parser/validator for Agent Skills `SKILL.md` frontmatter.
- `packages/contracts`: shared Zod schemas/types.
- `packages/db`: PostgreSQL schema, SQL migrations, seed data, DB integration tests.
- `packages/domain`: framework-independent registry business logic.
- `apps/api`: Next.js Route Handlers API for public read/search and admin registration/management.

Not implemented yet (Phase 2+): crawler/skills.sh ingestion, GitHub integration, community accounts, frontend marketplace, local SQLite library, CLI product, MCP server, agent adapters, embeddings/vector DB.

## Prerequisites

- Node.js 24+ (Node 26 Active LTS preferred; this environment was validated on Node 24)
- pnpm 10+
- Docker (for local PostgreSQL)

## Setup

```bash
pnpm install
cp .env.example .env
```

Edit `.env` if needed. For admin routes, set `TSUMU_ADMIN_API_KEY` to a long random secret (admin routes return `503` when not configured).

## Run locally

```bash
pnpm dev:db          # start PostgreSQL (Docker)
pnpm db:migrate      # apply SQL migrations
pnpm db:seed         # optional development seed data
pnpm dev             # start API on http://127.0.0.1:4000
```

API docs:

- Swagger UI: `http://127.0.0.1:4000/docs`
- OpenAPI JSON: `http://127.0.0.1:4000/openapi.json`

## Quality checks

```bash
pnpm lint
pnpm typecheck
pnpm format:check
pnpm test
pnpm build
```

Tests:

- `pnpm test:unit` runs skill-format + domain unit tests.
- `pnpm test:integration` runs DB + API integration tests (requires PostgreSQL reachable via `DATABASE_URL`).

## Environment variables

See `.env.example`. Key variables:

- `DATABASE_URL` - PostgreSQL connection string.
- `TSUMU_ADMIN_API_KEY` - Bearer token for `/v1/admin/*` (disabled when missing/placeholder).
- `CORS_ORIGINS` - comma-separated allowlist.
- `REQUEST_BODY_LIMIT_BYTES` - max request body size (default 1 MiB).

## Notes

- The registry stores source metadata/references, not full skill package contents.
- Skill parsing is data-only: it never fetches URLs and never executes scripts/instructions.
- A declared license is preserved as metadata; it is not treated as license verification.
