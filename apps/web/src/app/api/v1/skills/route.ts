import { getRegistryService } from "@/lib/service";
import { handleRouteError, jsonOk, jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { searchQuerySchema } from "@tsumu/contracts";

export const runtime = "nodejs";

function parseTags(searchParams: URLSearchParams): string[] | undefined {
  const all = searchParams.getAll("tag");
  if (all.length === 0) return undefined;
  // support repeatable ?tag=a&tag=b and comma-separated ?tag=a,b
  const split = all.flatMap((v) =>
    v
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  return split.length > 0 ? split : undefined;
}

export async function GET(req: Request) {
  const limited = rateLimit(req, { windowMs: 60_000, max: 120, keyPrefix: "public-search" });
  if (limited) return limited;
  try {
    const url = new URL(req.url);
    const sp = url.searchParams;
    // Do not allow public callers to filter by hidden statuses.
    if (sp.has("status")) {
      return jsonError(
        req,
        400,
        "INVALID_QUERY",
        "status filter is not supported on public search",
        [
          {
            field: "status",
            code: "UNSUPPORTED_FILTER",
            message: "Public search only returns published/deprecated skills",
          },
        ],
      );
    }
    const parsed = searchQuerySchema.safeParse({
      q: sp.get("q") ?? undefined,
      tag: parseTags(sp),
      namespace: sp.get("namespace") ?? undefined,
      source: sp.get("source") ?? undefined,
      license: sp.get("license") ?? undefined,
      limit: sp.get("limit") ?? undefined,
      cursor: sp.get("cursor") ?? undefined,
    });
    if (!parsed.success) {
      return jsonError(
        req,
        400,
        "VALIDATION_ERROR",
        "Invalid query parameters",
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          code: "INVALID_QUERY_PARAM",
          message: i.message,
        })),
      );
    }

    const q = parsed.data;
    const tags = Array.isArray(q.tag) ? q.tag : q.tag ? [q.tag] : undefined;
    const result = await getRegistryService().searchSkills({
      ...(q.q ? { q: q.q } : {}),
      ...(tags ? { tags } : {}),
      ...(q.namespace ? { namespace: q.namespace } : {}),
      ...(q.source ? { source: q.source } : {}),
      ...(q.license ? { license: q.license } : {}),
      limit: q.limit,
      ...(q.cursor ? { cursor: q.cursor } : {}),
    });
    return jsonOk(req, result);
  } catch (err) {
    return handleRouteError(req, err);
  }
}
