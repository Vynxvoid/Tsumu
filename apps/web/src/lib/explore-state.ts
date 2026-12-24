import { sourceProviderSchema, tagSlugSchema, type SourceProvider } from "@tsumu/contracts";

export const SKILL_PAGE_LIMIT = 20;

export const SORT_OPTIONS = [
  { value: "stars", label: "GitHub stars" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name (A-Z)" },
] as const;

export type ExploreSort = (typeof SORT_OPTIONS)[number]["value"];

export const SOURCE_OPTIONS = [
  { value: "skills_sh", label: "skills.sh" },
  { value: "github", label: "GitHub" },
  { value: "community", label: "Community" },
  { value: "manual", label: "Manual" },
  { value: "other", label: "Other" },
] as const satisfies ReadonlyArray<{ value: SourceProvider; label: string }>;

export type SearchParamValue = string | string[] | undefined;
export type SearchParamsRecord = Record<string, SearchParamValue>;

export type ExploreState = {
  q?: string;
  tags: string[];
  namespace?: string;
  source?: SourceProvider;
  license?: string;
  sort?: ExploreSort;
};

export type SkillListQuery = {
  q?: string;
  tags?: string[];
  namespace?: string;
  source?: SourceProvider;
  license?: string;
  limit: number;
  cursor?: string;
};

export type SkillListRequest = Omit<SkillListQuery, "limit"> & { limit?: number };

function firstString(value: SearchParamValue): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.find((item) => typeof item === "string");
  return undefined;
}

function cleanText(value: SearchParamValue, maxLength: number): string | undefined {
  const first = firstString(value)?.trim();
  if (!first || first.length > maxLength) return undefined;
  return first;
}

function parseTags(value: SearchParamValue): string[] {
  if (value === undefined) return [];
  const raw = Array.isArray(value) ? value : [value];
  const tags = raw
    .flatMap((item) => item.split(","))
    .map((item) => item.trim().toLowerCase())
    .filter((item) => tagSlugSchema.safeParse(item).success);
  return [...new Set(tags)];
}

function parseSort(value: SearchParamValue): ExploreSort | undefined {
  const first = firstString(value);
  if (first === "stars" || first === "newest" || first === "name") return first;
  return undefined;
}

export function parseExploreState(input: SearchParamsRecord): ExploreState {
  const q = cleanText(input.q, 200);
  const namespace = cleanText(input.namespace, 80);
  const license = cleanText(input.license, 255);
  const sourceValue = firstString(input.source);
  const parsedSource = sourceValue ? sourceProviderSchema.safeParse(sourceValue) : null;
  const sort = parseSort(input.sort);
  return {
    tags: parseTags(input.tag),
    ...(q ? { q } : {}),
    ...(namespace ? { namespace } : {}),
    ...(parsedSource?.success ? { source: parsedSource.data } : {}),
    ...(license ? { license } : {}),
    ...(sort ? { sort } : {}),
  };
}

export function parseExploreFromParam(value: SearchParamValue): ExploreState {
  const from = firstString(value);
  if (!from || !from.startsWith("/explore")) return { tags: [] };

  try {
    const base = "https://tsumu.invalid";
    const url = new URL(from, base);
    if (url.origin !== base || url.pathname !== "/explore") return { tags: [] };
    return parseExploreState({
      q: url.searchParams.get("q") ?? undefined,
      tag: url.searchParams.getAll("tag"),
      namespace: url.searchParams.get("namespace") ?? undefined,
      source: url.searchParams.get("source") ?? undefined,
      license: url.searchParams.get("license") ?? undefined,
    });
  } catch {
    return { tags: [] };
  }
}

export function hasActiveFilters(state: ExploreState): boolean {
  return Boolean(
    state.q || state.tags.length > 0 || state.namespace || state.source || state.license,
  );
}

function appendExploreParams(params: URLSearchParams, state: ExploreState): void {
  if (state.q) params.set("q", state.q);
  for (const tag of state.tags) params.append("tag", tag);
  if (state.namespace) params.set("namespace", state.namespace);
  if (state.source) params.set("source", state.source);
  if (state.license) params.set("license", state.license);
  if (state.sort && state.sort !== "stars") params.set("sort", state.sort);
}

export function buildExploreHref(state: ExploreState): string {
  const params = new URLSearchParams();
  appendExploreParams(params, state);
  const query = params.toString();
  return query ? `/explore?${query}` : "/explore";
}

export type RemovableExploreFilter =
  | { type: "q" }
  | { type: "tag"; value: string }
  | { type: "namespace" }
  | { type: "source" }
  | { type: "license" };

export function removeExploreFilter(
  state: ExploreState,
  filter: RemovableExploreFilter,
): ExploreState {
  if (filter.type === "q") {
    const { q: _removed, ...rest } = state;
    return rest;
  }
  if (filter.type === "namespace") {
    const { namespace: _removed, ...rest } = state;
    return rest;
  }
  if (filter.type === "source") {
    const { source: _removed, ...rest } = state;
    return rest;
  }
  if (filter.type === "license") {
    const { license: _removed, ...rest } = state;
    return rest;
  }
  return { ...state, tags: state.tags.filter((tag) => tag !== filter.value) };
}

export function buildExploreHrefWithQuery(state: ExploreState, q: string): string {
  const trimmed = q.trim();
  return buildExploreHref(
    trimmed ? { ...state, q: trimmed } : removeExploreFilter(state, { type: "q" }),
  );
}

export function exploreStateToSkillListQuery(state: ExploreState): SkillListQuery {
  return {
    limit: SKILL_PAGE_LIMIT,
    ...(state.q ? { q: state.q } : {}),
    ...(state.tags.length > 0 ? { tags: state.tags } : {}),
    ...(state.namespace ? { namespace: state.namespace } : {}),
    ...(state.source ? { source: state.source } : {}),
    ...(state.license ? { license: state.license } : {}),
  };
}

export function buildSkillListSearchParams(query: SkillListRequest): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  for (const tag of query.tags ?? []) params.append("tag", tag);
  if (query.namespace) params.set("namespace", query.namespace);
  if (query.source) params.set("source", query.source);
  if (query.license) params.set("license", query.license);
  params.set("limit", String(query.limit ?? SKILL_PAGE_LIMIT));
  if (query.cursor) params.set("cursor", query.cursor);
  return params;
}

export function canonicalSkillHref(canonicalId: string): string {
  const segments = canonicalId.split("/").map((segment) => encodeURIComponent(segment));
  return `/skills/${segments.join("/")}`;
}

export function skillNamespaceSlug(canonicalId: string): { namespace: string; slug: string } {
  const [namespace = canonicalId, slug = ""] = canonicalId.split("/");
  return { namespace, slug };
}

export function buildSkillDetailHref(canonicalId: string, fromHref?: string): string {
  const base = canonicalSkillHref(canonicalId);
  if (!fromHref) return base;
  const safeFrom = buildExploreHref(parseExploreFromParam(fromHref));
  return `${base}?from=${encodeURIComponent(safeFrom)}`;
}
