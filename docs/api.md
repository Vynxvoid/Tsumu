# API (Phase 1)

Base URL: `http://localhost:3000`
Base path: `/api/v1`

OpenAPI/Swagger UI: `/docs`  
OpenAPI JSON: `/api/openapi.json` (generated from `@tsumu/contracts` Zod schemas)

## Authentication (admin)

Admin endpoints (`/api/v1/admin/*`) require:

```http
Authorization: Bearer <TSUMU_ADMIN_API_KEY>
```

- Missing/invalid key: `401`.
- If `TSUMU_ADMIN_API_KEY` is not configured (or left as the placeholder), admin routes are disabled and return `503` (`ADMIN_DISABLED`).
- Admin routes are rate-limited.

## Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request contains invalid fields.",
    "details": [{ "field": "description", "code": "INVALID_FIELD", "message": "..." }],
    "request_id": "..."
  }
}
```

Common statuses: `400` invalid request/query/body, `401` unauthorized, `404` not found, `409` conflict/invalid transition, `413` body too large, `422` semantically invalid, `429` rate limited, `500` internal error, `503` DB unavailable/admin disabled.

## Endpoints

### Health

- `GET /api/health/live` - process liveness (no DB dependency).
- `GET /api/health/ready` - DB readiness (`503` when DB unavailable; `Cache-Control: no-store`).

### Public

- `GET /api/v1/skills` - search/list published skills (public results are `published` + `deprecated` only).
  - Query: `q`, `tag` (repeatable or comma-separated), `namespace`, `source` (`skills_sh|github|community|manual|other`), `license`, `limit` (1-100, default 20), `cursor`.
  - Uses PostgreSQL full-text search over name+description when `q` is provided; cursor pagination (`page.has_more`, `page.next_cursor`).
- `GET /api/v1/skills/:namespace/:slug` - skill detail (metadata, publisher, tags, sources, latest version). Hidden statuses return 404.
- `GET /api/v1/skills/:namespace/:slug/versions` - version history (desc).
- `GET /api/v1/skills/:namespace/:slug/sources` - active source references.
- `GET /api/v1/tags` - tags with published-skill counts.

### Admin (Bearer key)

- `POST /api/v1/admin/skills` - register skill (creates draft). Body includes namespace/slug, normalized metadata, rawFrontmatter, publisher or publisherId, tags, sources[].
  - Idempotent when same canonical + same source identity is re-submitted (returns existing, `created:false`).
  - Conflict (`409`) when canonical exists with a different source identity.
- `POST /api/v1/admin/skills/:skillId/sources` - add source reference.
- `POST /api/v1/admin/skills/:skillId/versions` - add version record.
- `PATCH /api/v1/admin/skills/:skillId/status` - lifecycle transition (`draft|published|deprecated|quarantined|removed`).
- `POST /api/v1/admin/skills/validate` - validate a `SKILL.md` payload (no fetch/exec).

## Pagination

Cursor-based. Response includes:

```json
{ "items": [...], "page": { "limit": 20, "has_more": true, "next_cursor": "..." } }
```

Pass `next_cursor` as `cursor` to fetch the next page. Ordering is deterministic (ranked when `q` is set, otherwise newest published/created first; tie-broken by id).

## Example: register + publish

```bash
curl -X POST http://localhost:3000/api/v1/admin/skills \
  -H "Authorization: Bearer $TSUMU_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "namespace":"acme",
    "slug":"hello-skill",
    "metadata":{"name":"hello-skill","description":"Example skill.","license":"MIT"},
    "publisher":{"slug":"acme","displayName":"Acme","publisherType":"organization"},
    "tags":["example"],
    "sources":[{"provider":"github","sourceUrl":"https://github.com/example/repo/tree/<commit>/skills/hello-skill","repositoryUrl":"https://github.com/example/repo","directoryPath":"skills/hello-skill","refType":"commit","refValue":"<full-commit-sha>","isPrimary":true}]
  }'
```

Then publish:

```bash
curl -X PATCH http://localhost:3000/api/v1/admin/skills/<skillId>/status \
  -H "Authorization: Bearer $TSUMU_ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"published"}'
```
