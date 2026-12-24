# Tsumu

**A foundation for discovering and managing Agent Skills.**

Tsumu is a central registry for Agent Skills metadata and source references, a reusable TypeScript parser for Agent Skills `SKILL.md` files, and a public marketplace frontend for discovering published skills. Registry records point to skill sources, while a user's personal library is left for a later phase.

## Why Tsumu?

Agent Skills can come from multiple catalogs and repositories. Tsumu gives them a canonical registry identity, keeps their publisher and source provenance, records versions, and makes published entries searchable through a REST API. The parser validates the upstream `SKILL.md` format without fetching URLs or executing skill content.

## Features

- Search public skills with PostgreSQL full-text search, filters, and cursor pagination.
- Browse the public marketplace at `/`, `/explore`, and `/skills/:namespace/:slug` with URL-driven search and filters, cursor-based Load more pagination, and light/dark Violet Dusk themes.
- Register skills, publishers, tags, source references, and versions through protected admin endpoints.
- Manage lifecycle status while keeping drafts and hidden statuses out of public reads.
- Parse and validate Agent Skills YAML frontmatter in a standalone package.
- Explore the API through OpenAPI at `/docs`.
- Run the registry locally with PostgreSQL in Docker Compose.

**Phase 2 does not include** the crawler or source ingestion, user accounts or authentication, publishing workflows, installation, My Library, local SQLite storage, CLI, MCP server, agent adapters, vector search, payments, reviews, analytics, or execution of skill scripts.

## Tech stack

- Next.js App Router, React, and TypeScript
- pnpm workspaces
- Zod contracts and YAML parsing
- PostgreSQL, postgres.js, Drizzle ORM, and Drizzle Kit
- Vitest, ESLint, Prettier, Pino, and dotenv

## Prerequisites

- Node.js 24 or later
- pnpm 10 (the repository pins 10.15.0)
- Docker with Docker Compose

## Installation and setup

Install dependencies from the repository root:

```bash
pnpm install
```

Create a root `.env` file with local settings. `.env` is ignored by Git; do not commit it.

```dotenv
NODE_ENV=development
PORT=3000
LOG_LEVEL=info
DATABASE_URL=postgres://tsumu:WRITE_DATABASE_PASSWORD@localhost:5432/tsumu
TSUMU_ADMIN_API_KEY=replace-with-a-long-random-local-secret
REQUEST_BODY_LIMIT_BYTES=1048576
NEXT_TELEMETRY_DISABLED=1
# Optional: absolute canonical/Open Graph origin for the marketplace frontend
# TSUMU_SITE_URL=https://skills.example.com
```

The web app, migration command, seed command, and Drizzle config load the root `.env` with dotenv. `TSUMU_SITE_URL` is optional; when set it must be an `http` or `https` URL and is used only for canonical and Open Graph URLs. Admin routes return `503 ADMIN_DISABLED` while the key is missing or still set to the placeholder. Use the same key in your admin request's Bearer header.

## Run locally

Start PostgreSQL, apply migrations, optionally add synthetic development fixtures, and start Next.js:

```bash
pnpm dev:db
pnpm db:migrate
pnpm db:seed       # optional
pnpm dev
```

Open:

- Marketplace home: <http://localhost:3000>
- Explore and search: <http://localhost:3000/explore>
- Skill detail: `http://localhost:3000/skills/:namespace/:slug`
- API reference: <http://localhost:3000/docs>
- OpenAPI JSON: <http://localhost:3000/api/openapi.json>
- Liveness: <http://localhost:3000/api/health/live>
- Readiness: <http://localhost:3000/api/health/ready>

PostgreSQL data persists in the named Docker volume `tsumu_postgres_data`. `pnpm dev:db:down` stops the service but retains the volume. Avoid `docker compose down -v` unless you intend to delete the database data. The seed command uses synthetic metadata and refuses to run when `NODE_ENV=production`.

## Marketplace frontend (Phase 2)

Routes:

- `/` introduces Tsumu, accepts a search query, shows public tags with real skill counts, and previews the newest public skills in the registry's normal publication order.
- `/explore` is the catalogue. Search and filters are URL-driven using only the supported public API parameters: `q`, `tag` (repeatable), `namespace`, `source`, and `license`. Filter changes reset pagination; Load more follows `page.next_cursor` and deduplicates returned items. Active filters can be removed individually or cleared together.
- `/skills/:namespace/:slug` shows public skill metadata, publisher, tags, declared license, active sources, and version history. Unknown or hidden skills use the Next.js not-found state. Optional fields and sections are hidden when the API does not return them.
- `/docs` and `/api/openapi.json` remain the Phase 1 API reference and contract.

The frontend never imports the Drizzle client or queries PostgreSQL from page/component code. Server Components call the existing server-only registry service through `apps/web/src/lib/registry.ts`, which validates responses with schemas from `@tsumu/contracts`. Interactive client work (theme choice, search/filter submissions, and Load more) calls the same-origin public `/api/v1/skills` route through the typed client in `apps/web/src/lib/registry-client.ts`. Registry-backed pages are dynamically rendered and client reads use `cache: "no-store"` so mutable registry data is not cached indefinitely.

Theme and typography live in `apps/web/src/app/globals.css` and `apps/web/src/app/fonts.ts`. The Violet Dusk light and dark tokens are the single palette, Plus Jakarta Sans is the primary face, and JetBrains Mono is used for code and technical identifiers. `apps/web/src/lib/theme.ts` and `apps/web/src/components/theme/theme-control.tsx` provide persisted Light, Dark, and System preferences with a pre-paint script to avoid a wrong-theme flash.

Frontend tests live in `apps/web/tests` and use Vitest with jsdom and Testing Library. They cover URL-state parsing, registry client error mapping, theme behavior, homepage/empty/error rendering, Explore filters and pagination, and skill detail rendering/not-found behavior. Database-backed API integration tests still require PostgreSQL.

## API usage

Base URL: `http://localhost:3000`. All registry routes use `/api/v1`.

### Public endpoints

| Method | Endpoint                                   | Description                                                                                                                  |
| ------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/skills`                           | Search/list published and deprecated skills. Query options: `q`, `tag`, `namespace`, `source`, `license`, `limit`, `cursor`. |
| `GET`  | `/api/v1/skills/:namespace/:slug`          | Read public skill metadata and attribution.                                                                                  |
| `GET`  | `/api/v1/skills/:namespace/:slug/versions` | Read version history.                                                                                                        |
| `GET`  | `/api/v1/skills/:namespace/:slug/sources`  | Read active source references.                                                                                               |
| `GET`  | `/api/v1/tags`                             | Read tags and public skill counts.                                                                                           |

### Admin endpoints

Send `Authorization: Bearer <TSUMU_ADMIN_API_KEY>` to all admin endpoints.

| Method  | Endpoint                                 | Description                                                                  |
| ------- | ---------------------------------------- | ---------------------------------------------------------------------------- |
| `POST`  | `/api/v1/admin/skills`                   | Register skill metadata and one or more sources; new skills start as drafts. |
| `POST`  | `/api/v1/admin/skills/:skillId/sources`  | Add a source reference.                                                      |
| `POST`  | `/api/v1/admin/skills/:skillId/versions` | Add a version record.                                                        |
| `PATCH` | `/api/v1/admin/skills/:skillId/status`   | Apply a valid lifecycle transition.                                          |
| `POST`  | `/api/v1/admin/skills/validate`          | Validate supplied `SKILL.md` text without fetching or executing it.          |

Example registration:

```bash
curl -X POST http://localhost:3000/api/v1/admin/skills \
  -H "Authorization: Bearer $TSUMU_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "namespace":"demo",
    "slug":"hello-skill",
    "metadata":{"name":"hello-skill","description":"A demo skill for registry testing."},
    "publisher":{"slug":"demo","displayName":"Demo Publisher","publisherType":"community"},
    "tags":["demo","testing"],
    "sources":[{"provider":"manual","sourceUrl":"https://example.com/hello-skill","refType":"unknown","isPrimary":true}]
  }'
```

This creates a draft. Publish it explicitly with `PATCH /api/v1/admin/skills/:skillId/status` and body `{"status":"published"}`. The static admin key is a bearer token, not a JWT. More request/response details and error codes are in [`docs/api.md`](docs/api.md).

## Tests and quality checks

Run the project's automated checks from the root:

```bash
pnpm test
pnpm lint
pnpm typecheck
pnpm format:check
pnpm build
```

Focused test commands:

```bash
pnpm test:unit         # parser and domain unit suites
pnpm test:integration  # DB and API integration suites; requires PostgreSQL
```

The API tests call exported Route Handler functions. They are not browser tests, and the integration suite should be run locally against PostgreSQL to verify database-backed behavior. Frontend component and utility tests run in Vitest with jsdom and Testing Library without requiring a browser.

## Project layout

```text
apps/web/                 Next.js app and HTTP API
packages/contracts/       Shared Zod schemas and types
packages/skill-format/    Agent Skills SKILL.md parser/validator
packages/domain/          Registry business rules and services
packages/db/              Drizzle schema, migrations, seed, DB tests
docs/                     Architecture, API, and parser docs
examples/skills/          Valid and invalid parser examples
```

## Safety and data notes

- Source URLs are stored as references; Phase 1 does not fetch them.
- The parser treats file content as data and never evaluates Markdown, HTML, scripts, or commands.
- A declared license is preserved as metadata; it is not independently verified and does not prove redistribution permission.
- Public endpoints expose only `published` and `deprecated` records.
- Rate limiting is in-memory and process-local; production-wide enforcement needs a shared store or gateway.
- User library storage and cached skill contents are future functionality; Phase 1 stores registry metadata, not complete skill packages.

## Contributing

Before proposing a change, read [`docs/architecture.md`](docs/architecture.md) and keep work within the stated phase scope. Run lint, type-check, formatting, tests, and build checks relevant to your change. Do not include `.env`, credentials, or third-party skill contents in contributions.

## Credits and references

- The `SKILL.md` parser follows the [Agent Skills specification](https://agentskills.io/specification).
- API and data design details are documented in [`docs/api.md`](docs/api.md), [`docs/architecture.md`](docs/architecture.md), and [`docs/agent-skills-format.md`](docs/agent-skills-format.md).

## License

Tsumu is distributed under the [Apache License 2.0](LICENSE).
