import type { Metadata } from "next";
import Link from "next/link";
import type { PublicSkillListResponse, TagSummary } from "@tsumu/contracts";
import { buildExploreHref } from "@/lib/explore-state";
import { formatSourceProvider } from "@/lib/format";
import { listPublicTags, searchPublicSkills } from "@/lib/registry";
import { canonicalAlternates } from "@/lib/site";
import { GlyphArt } from "@/components/ui/glyph-art";
import { ConstellationGrid } from "@/components/ui/constellation-grid";
import styles from "@/components/home/home.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tsumu Agent Skills registry",
  description:
    "Discover reusable Agent Skills, inspect SKILL.md metadata, and trace upstream sources and versions.",
  ...canonicalAlternates("/"),
};

type HomeData = {
  skills: PublicSkillListResponse | null;
  tags: TagSummary[] | null;
};

async function getHomeData(): Promise<HomeData> {
  const [skillsResult, tagsResult] = await Promise.allSettled([
    searchPublicSkills({ limit: 6 }),
    listPublicTags(),
  ]);
  return {
    skills: skillsResult.status === "fulfilled" ? skillsResult.value : null,
    tags: tagsResult.status === "fulfilled" ? tagsResult.value : null,
  };
}

const DIFF_ROWS = [
  { num: "01", kind: "del", text: "Skills scattered across repos, gists, and chat notes" },
  { num: "02", kind: "add", text: "One canonical namespace/slug record per skill" },
  { num: "03", kind: "del", text: "Mutable branch links with no provenance trail" },
  { num: "04", kind: "add", text: "Pinned commit SHAs stored apart from discovery URLs" },
  { num: "05", kind: "del", text: "Unverified or missing license assumptions" },
  { num: "06", kind: "add", text: "Declared licenses preserved verbatim, or marked undeclared" },
  { num: "07", kind: "del", text: "Proprietary skill formats or auto-executed scripts" },
  { num: "08", kind: "add", text: "Standard SKILL.md parsed safely as inert data" },
] as const;

export default async function HomePage() {
  const { skills, tags } = await getHomeData();
  const publicTags = tags?.filter((tag) => tag.skill_count > 0).slice(0, 12) ?? [];

  return (
    <div className={styles.terminalPage}>
      <section className={styles.hero} aria-labelledby="home-hero-title">
        <ConstellationGrid />
        <div className={`container ${styles.heroInner}`}>
          <div className={styles.heroCopy}>
            <h1 id="home-hero-title" className={styles.heroTitle}>
              One registry for reusable Agent Skills.
            </h1>
            <p className={styles.heroLede}>
              Search published metadata, inspect SKILL.md definitions, and trace upstream sources.
            </p>
            <form className={styles.searchForm} action="/explore" method="get" role="search">
              <label htmlFor="home-search-q" className={styles.searchLabel}>
                Search the registry
              </label>
              <div className={styles.searchControl}>
                <span className={styles.searchPrompt} aria-hidden="true">
                  $
                </span>
                <input
                  id="home-search-q"
                  name="q"
                  type="search"
                  placeholder="name, framework, or task"
                  maxLength={200}
                  autoComplete="off"
                  enterKeyHint="search"
                  className={styles.searchInput}
                />
                <button className={styles.primaryBtn} type="submit">
                  Search
                </button>
              </div>
            </form>
            <div className={styles.heroActions}>
              <Link className={styles.secondaryBtn} href="/explore">
                Explore skills
              </Link>
              <Link className={styles.dottedLink} href="/docs">
                API docs
              </Link>
            </div>
          </div>

          <div className={styles.heroGlyph}>
            <GlyphArt
              variant="logo"
              ariaLabel="Interactive ASCII rendering of the Tsumu logo mark"
            />
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="home-catalog-title">
        <div className="container">
          <div className={styles.sectionHead}>
            <div>
              <h2 id="home-catalog-title" className={styles.sectionTitle}>
                Published skills
              </h2>
              <p className={styles.sectionLead}>
                # Indexed from GitHub, skills.sh, and community submissions.
              </p>
            </div>
            <Link className={styles.secondaryBtn} href="/explore">
              View all skills
            </Link>
          </div>

          {publicTags.length > 0 ? (
            <ul className={styles.tagStrip} aria-label="Browse by tag">
              {publicTags.map((tag) => (
                <li key={tag.slug}>
                  <Link className={styles.tagLink} href={buildExploreHref({ tags: [tag.slug] })}>
                    <span>{tag.label}</span>
                    <span className={styles.tagCount}>{tag.skill_count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          {skills === null ? (
            <div className={styles.well} role="status">
              <h3 className={styles.wellTitle}>Registry database is unavailable</h3>
              <p className={styles.wellDesc}>
                Start PostgreSQL locally and run migrations and seed scripts to load published
                skills here.
              </p>
              <div className={styles.heroActions}>
                <Link className={styles.primaryBtn} href="/docs">
                  Open API docs
                </Link>
                <a className={styles.secondaryBtn} href="/">
                  Retry
                </a>
              </div>
            </div>
          ) : skills.items.length === 0 ? (
            <div className={styles.well}>
              <h3 className={styles.wellTitle}>No published skills yet</h3>
              <p className={styles.wellDesc}>
                Published entries appear here once registered and approved. See the API reference
                for the registration contract.
              </p>
              <Link className={styles.secondaryBtn} href="/docs">
                Read API reference
              </Link>
            </div>
          ) : (
            <ul className={styles.synopsisList} aria-label="Published skill listings">
              {skills.items.map((skill) => {
                const [namespace = "", slug = ""] = skill.canonical_id.split("/");
                const href = namespace && slug ? `/skills/${namespace}/${slug}` : "/explore";
                return (
                  <li key={skill.id} className={styles.synopsisRow}>
                    <Link href={href} className={styles.synopsisLink}>
                      <span className={styles.synopsisId}>
                        {namespace ? `${namespace}/` : ""}
                        <span className={styles.synopsisSlug}>{slug || skill.name}</span>
                      </span>
                      <p className={styles.synopsisDesc}>{skill.description}</p>
                      <span className={styles.synopsisMeta}>
                        <span className={styles.synopsisVersion}>
                          {skill.latest_version
                            ? skill.latest_version.version_label
                            : "unversioned"}
                        </span>
                        <span>{skill.license_declared ?? "undeclared"}</span>
                        <span>
                          {skill.primary_source
                            ? formatSourceProvider(skill.primary_source.provider)
                            : "unknown source"}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="home-diff-title">
        <div className="container">
          <div className={styles.sectionHead}>
            <div>
              <h2 id="home-diff-title" className={styles.sectionTitle}>
                Reference-first provenance
              </h2>
              <p className={styles.sectionLead}>
                # Unified diff comparing scattered skill links with the Tsumu registry model.
              </p>
            </div>
          </div>

          <div className={styles.diff} role="region" aria-label="Registry model comparison diff">
            <div className={styles.diffHeader}>
              <span>--- a/scattered-links</span>
              <span>+++ b/tsumu-registry</span>
            </div>
            <ol className={styles.diffLines}>
              {DIFF_ROWS.map((row) => (
                <li
                  key={row.num}
                  className={`${styles.diffLine} ${row.kind === "add" ? styles.diffAdd : styles.diffDel}`}
                >
                  <span className={styles.diffNum}>{row.num}</span>
                  <span className={styles.diffSign} aria-hidden="true">
                    {row.kind === "add" ? "+" : "-"}
                  </span>
                  <span className={styles.diffText}>{row.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.sectionLast}`}
        aria-labelledby="home-api-title"
      >
        <div className="container">
          <div className={styles.sectionHead}>
            <div>
              <h2 id="home-api-title" className={styles.sectionTitle}>
                Public registry API
              </h2>
              <p className={styles.sectionLead}>
                # Phase 1 REST endpoints with OpenAPI 3.1 schemas generated from Zod contracts.
              </p>
            </div>
          </div>

          <ul className={styles.endpointList} aria-label="Public registry endpoints">
            <li className={styles.endpointRow}>
              <span className={styles.endpointMethod}>GET</span>
              <span className={styles.endpointPath}>/api/v1/skills</span>
              <span className={styles.endpointDesc}>Full-text search with cursor pagination</span>
            </li>
            <li className={styles.endpointRow}>
              <span className={styles.endpointMethod}>GET</span>
              <span className={styles.endpointPath}>/api/v1/skills/:namespace/:slug</span>
              <span className={styles.endpointDesc}>Canonical metadata, publisher, and tags</span>
            </li>
            <li className={styles.endpointRow}>
              <span className={styles.endpointMethod}>GET</span>
              <span className={styles.endpointPath}>/api/v1/skills/:namespace/:slug/sources</span>
              <span className={styles.endpointDesc}>Active discovery and repository sources</span>
            </li>
            <li className={styles.endpointRow}>
              <span className={styles.endpointMethod}>GET</span>
              <span className={styles.endpointPath}>/api/v1/skills/:namespace/:slug/versions</span>
              <span className={styles.endpointDesc}>Version history and immutability flags</span>
            </li>
            <li className={styles.endpointRow}>
              <span className={styles.endpointMethod}>GET</span>
              <span className={styles.endpointPath}>/api/v1/tags</span>
              <span className={styles.endpointDesc}>Normalized tags and published counts</span>
            </li>
          </ul>

          <div className={styles.closingBar}>
            <Link className={styles.primaryBtn} href="/explore">
              Explore skills
            </Link>
            <Link className={styles.dottedLink} href="/api/openapi.json">
              OpenAPI JSON
            </Link>
            <Link className={styles.dottedLink} href="/docs">
              API reference
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
