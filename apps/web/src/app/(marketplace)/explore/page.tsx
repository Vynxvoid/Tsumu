import type { Metadata } from "next";
import type { TagSummary } from "@tsumu/contracts";
import {
  buildExploreHref,
  exploreStateToSkillListQuery,
  parseExploreState,
  type SearchParamsRecord,
} from "@/lib/explore-state";
import { listPublicTags, searchPublicSkills } from "@/lib/registry";
import { canonicalAlternates } from "@/lib/site";
import { ActiveFilters } from "@/components/explore/active-filters";
import { ExploreFiltersForm } from "@/components/explore/explore-filters-form";
import { ExploreSearchForm } from "@/components/explore/explore-search-form";
import { SkillResults } from "@/components/explore/skill-results";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore skills",
  description:
    "Search the Tsumu registry for public Agent Skills by name, description, tag, namespace, source provider, and declared license.",
  ...canonicalAlternates("/explore"),
};

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const state = parseExploreState(await searchParams);
  const query = exploreStateToSkillListQuery(state);
  const fromHref = buildExploreHref(state);

  const [skillsResult, tagsResult] = await Promise.allSettled([
    searchPublicSkills(query),
    listPublicTags(),
  ]);

  if (skillsResult.status === "rejected") {
    throw skillsResult.reason;
  }

  const tags: TagSummary[] = tagsResult.status === "fulfilled" ? tagsResult.value : [];
  const tagsUnavailable = tagsResult.status === "rejected";

  return (
    <>
      <div className="container explore-head">
        <header className="page-head">
          <h1>Explore skills</h1>
          <p>Search public skill metadata, sources, and versions.</p>
        </header>
      </div>

      <div className="container explore-body">
        <ExploreSearchForm key={`search-${fromHref}`} state={state} />

        <div className="explore-layout">
          <aside className="explore-sidebar" aria-label="Skill filters">
            <ExploreFiltersForm
              key={`filters-${fromHref}`}
              state={state}
              tags={tags}
              tagsUnavailable={tagsUnavailable}
            />
          </aside>

          <section className="explore-results" aria-labelledby="explore-results-heading">
            <h2 className="visually-hidden" id="explore-results-heading">
              Skill results
            </h2>
            <ActiveFilters state={state} />
            <SkillResults
              key={`results-${fromHref}`}
              initialResponse={skillsResult.value}
              query={query}
              state={state}
              fromHref={fromHref}
            />
          </section>
        </div>
      </div>
    </>
  );
}
