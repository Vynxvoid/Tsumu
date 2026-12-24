import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type {
  PublicSkillDetail,
  PublicSkillDetailSource,
  PublicSkillVersion,
} from "@tsumu/contracts";
import {
  buildExploreHref,
  hasActiveFilters,
  parseExploreFromParam,
  type SearchParamsRecord,
} from "@/lib/explore-state";
import {
  formatDate,
  formatPublisherType,
  formatSourceProvider,
  formatVersionKind,
  safeHttpUrl,
  displayUrl,
} from "@/lib/format";
import { RegistryNotFoundError, getPublicSkillDetail, getSkillPageData } from "@/lib/registry";
import { canonicalAlternates } from "@/lib/site";
import { TagLinks } from "@/components/skills/skill-list";
import { SkillMdPanel } from "@/components/skills/skill-md-panel";
import { ArrowLeftIcon, ExternalLinkIcon } from "@/components/ui/icons";
import styles from "@/components/skills/skill-detail.module.css";

export const dynamic = "force-dynamic";

type DetailPageProps = {
  params: Promise<{ namespace: string; slug: string }>;
  searchParams: Promise<SearchParamsRecord>;
};

function skillPath(namespace: string, slug: string): string {
  return `/skills/${encodeURIComponent(namespace)}/${encodeURIComponent(slug)}`;
}

export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const { namespace, slug } = await params;
  try {
    const skill = await getPublicSkillDetail(namespace, slug);
    return {
      title: skill.name,
      description: skill.description,
      openGraph: {
        type: "article",
        siteName: "Tsumu",
        title: skill.name,
        description: skill.description,
      },
      ...canonicalAlternates(skillPath(namespace, slug)),
    };
  } catch (error) {
    if (error instanceof RegistryNotFoundError) {
      return {
        title: "Skill not found",
        description: "The requested skill is not publicly listed in the Tsumu registry.",
      };
    }
    throw error;
  }
}

function ExternalTextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className={styles.externalLink} href={href} target="_blank" rel="noopener noreferrer">
      <span>{children}</span>
      <ExternalLinkIcon />
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={styles.factItem}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function SourcesSection({ sources }: { sources: PublicSkillDetail["sources"] }) {
  return (
    <section className={styles.section} aria-labelledby="sources-heading">
      <h2 id="sources-heading" className={styles.sectionTitle}>
        Sources
      </h2>
      {sources.length === 0 ? (
        <p className={styles.empty}>No active sources are listed for this skill.</p>
      ) : (
        <ol className={styles.recordList}>
          {sources.map((source) => (
            <SourceItem key={source.id} source={source} />
          ))}
        </ol>
      )}
    </section>
  );
}

function SourceItem({ source }: { source: PublicSkillDetailSource }) {
  const sourceUrl = safeHttpUrl(source.source_url);
  const repositoryUrl = safeHttpUrl(source.repository_url);
  const lastSeen = formatDate(source.last_seen_at);
  const added = formatDate(source.created_at);

  return (
    <li className={styles.recordCard}>
      <article>
        <div className={styles.recordHead}>
          <h3 className={styles.recordTitle}>{formatSourceProvider(source.provider)}</h3>
          {source.is_primary ? (
            <span className={`${styles.badge} ${styles.badgeAccent}`}>Primary source</span>
          ) : null}
        </div>
        {sourceUrl ? (
          <div style={{ marginBlock: "0.75rem" }}>
            <ExternalTextLink href={sourceUrl}>{displayUrl(sourceUrl)}</ExternalTextLink>
          </div>
        ) : null}
        <dl className={styles.metaInline}>
          {repositoryUrl ? (
            <Fact label="Repository">
              <ExternalTextLink href={repositoryUrl}>{displayUrl(repositoryUrl)}</ExternalTextLink>
            </Fact>
          ) : null}
          {source.directory_path ? (
            <Fact label="Directory">
              <code className={styles.code}>{source.directory_path}</code>
            </Fact>
          ) : null}
          <Fact label="Reference">
            <span>
              {source.ref_type}
              {source.ref_value ? (
                <>
                  {" "}
                  <code className={styles.code}>{source.ref_value}</code>
                </>
              ) : null}
            </span>
          </Fact>
          {lastSeen ? (
            <Fact label="Last seen">
              <time dateTime={source.last_seen_at ?? undefined}>{lastSeen}</time>
            </Fact>
          ) : null}
          {added ? (
            <Fact label="Added">
              <time dateTime={source.created_at}>{added}</time>
            </Fact>
          ) : null}
        </dl>
      </article>
    </li>
  );
}

function VersionsSection({
  versions,
  sources,
}: {
  versions: PublicSkillVersion[];
  sources: PublicSkillDetail["sources"];
}) {
  return (
    <section className={styles.section} aria-labelledby="versions-heading">
      <h2 id="versions-heading" className={styles.sectionTitle}>
        Versions
      </h2>
      {versions.length === 0 ? (
        <p className={styles.empty}>No versions are listed for this skill.</p>
      ) : (
        <ol className={styles.recordList}>
          {versions.map((version) => (
            <VersionItem key={version.id} version={version} sources={sources} />
          ))}
        </ol>
      )}
    </section>
  );
}

function VersionItem({
  version,
  sources,
}: {
  version: PublicSkillVersion;
  sources: PublicSkillDetail["sources"];
}) {
  const created = formatDate(version.created_at);
  const linkedSource = version.source_id
    ? sources.find((source) => source.id === version.source_id)
    : undefined;
  const manifestKeys = Object.keys(version.manifest);

  return (
    <li className={styles.recordCard}>
      <article>
        <div className={styles.recordHead}>
          <h3 className={styles.recordTitle}>{version.version_label}</h3>
          {version.is_immutable ? (
            <span className={`${styles.badge} ${styles.badgeAccent}`}>Immutable</span>
          ) : null}
        </div>
        <dl className={styles.metaInline}>
          <Fact label="Kind">{formatVersionKind(version.version_kind)}</Fact>
          {linkedSource ? (
            <Fact label="Source">
              <span>
                {formatSourceProvider(linkedSource.provider)}
                {linkedSource.directory_path ? (
                  <>
                    {" "}
                    <code className={styles.code}>{linkedSource.directory_path}</code>
                  </>
                ) : null}
              </span>
            </Fact>
          ) : null}
          {created ? (
            <Fact label="Created">
              <time dateTime={version.created_at}>{created}</time>
            </Fact>
          ) : null}
          {version.source_commit_sha ? (
            <Fact label="Commit SHA">
              <code className={styles.code}>{version.source_commit_sha}</code>
            </Fact>
          ) : null}
          {version.content_sha256 ? (
            <Fact label="Content SHA-256">
              <code className={styles.code}>{version.content_sha256}</code>
            </Fact>
          ) : null}
        </dl>
        {version.release_notes ? (
          <div className={styles.notes}>
            <h4 className={styles.notesTitle}>Release notes</h4>
            <p className={styles.notesBody}>{version.release_notes}</p>
          </div>
        ) : null}
        {manifestKeys.length > 0 ? (
          <details className={styles.manifest}>
            <summary>Manifest</summary>
            <pre>{JSON.stringify(version.manifest, null, 2)}</pre>
          </details>
        ) : null}
      </article>
    </li>
  );
}

function MetadataSection({ skill }: { skill: PublicSkillDetail }) {
  const entries = Object.entries(skill.metadata);
  const hasAny = Boolean(skill.compatibility || skill.allowed_tools || entries.length > 0);

  return (
    <section className={styles.section} aria-labelledby="metadata-heading">
      <h2 id="metadata-heading" className={styles.sectionTitle}>
        Declared metadata
      </h2>
      {!hasAny ? (
        <p className={styles.empty}>No additional metadata is declared for this skill.</p>
      ) : (
        <div className={styles.metaBox}>
          <dl className={styles.metaInline}>
            {skill.compatibility ? <Fact label="Compatibility">{skill.compatibility}</Fact> : null}
            {entries.map(([key, value]) => (
              <Fact key={key} label={key}>
                <span>{value}</span>
              </Fact>
            ))}
            {skill.allowed_tools ? (
              <Fact label="Allowed tools">
                <pre className={styles.codeBlock}>{skill.allowed_tools}</pre>
              </Fact>
            ) : null}
          </dl>
        </div>
      )}
    </section>
  );
}

export default async function SkillDetailPage({ params, searchParams }: DetailPageProps) {
  const { namespace, slug } = await params;
  const rawSearchParams = await searchParams;

  let data: Awaited<ReturnType<typeof getSkillPageData>>;
  try {
    data = await getSkillPageData(namespace, slug);
  } catch (error) {
    if (error instanceof RegistryNotFoundError) notFound();
    throw error;
  }

  const { skill, versions } = data;
  const backState = parseExploreFromParam(rawSearchParams.from);
  const backHref = buildExploreHref(backState);
  const backLabel = hasActiveFilters(backState) ? "Back to Explore results" : "Back to Explore";
  const created = formatDate(skill.created_at);
  const updated = formatDate(skill.updated_at);
  const published = formatDate(skill.published_at);
  const publisherHomepage = safeHttpUrl(skill.publisher?.homepage_url);
  const latestVersionCreated = formatDate(skill.latest_version?.created_at);
  const statusLabel = skill.status === "deprecated" ? "Deprecated" : "Published";

  return (
    <div className={styles.page}>
      <div className="container">
        <Link className={styles.backLink} href={backHref}>
          <ArrowLeftIcon />
          <span>{backLabel}</span>
        </Link>

        <header className={styles.head}>
          <div className={styles.headMain}>
            <p className={styles.identity}>
              {skill.namespace}/{skill.slug}
            </p>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{skill.name}</h1>
              {skill.status === "deprecated" ? (
                <span className={`${styles.badge} ${styles.badgeWarning}`}>Deprecated</span>
              ) : null}
            </div>
            <p className={styles.description}>{skill.description}</p>
            <TagLinks tags={skill.tags} ariaLabel="Skill tags" />
            <SkillMdPanel
              name={skill.name}
              description={skill.description}
              licenseDeclared={skill.license_declared}
              compatibility={skill.compatibility}
              allowedTools={skill.allowed_tools}
              metadata={skill.metadata}
              rawFrontmatter={skill.raw_frontmatter}
            />
          </div>

          <aside className={styles.aside} aria-labelledby="registry-details-heading">
            <h2 id="registry-details-heading" className={styles.asideTitle}>
              Registry details
            </h2>
            <dl className={styles.factList}>
              <Fact label="Namespace">{skill.namespace}</Fact>
              <Fact label="Publisher">
                {skill.publisher ? (
                  <>
                    <span>{skill.publisher.display_name}</span>
                    <span className={styles.factSub}>
                      {formatPublisherType(skill.publisher.publisher_type)}
                    </span>
                  </>
                ) : (
                  "Not listed"
                )}
              </Fact>
              {publisherHomepage ? (
                <Fact label="Publisher site">
                  <ExternalTextLink href={publisherHomepage}>
                    {displayUrl(publisherHomepage)}
                  </ExternalTextLink>
                </Fact>
              ) : null}
              <Fact label="Status">{statusLabel}</Fact>
              <Fact label="Declared license">
                <span>{skill.license_declared ?? "Not declared"}</span>
                {skill.license_declared ? (
                  <span className={styles.factNote}>
                    Declared metadata. Tsumu has not independently verified this license.
                  </span>
                ) : null}
              </Fact>
              {skill.latest_version ? (
                <Fact label="Latest version">
                  <span>{skill.latest_version.version_label}</span>
                  {latestVersionCreated ? (
                    <span className={styles.factSub}>
                      Added{" "}
                      <time dateTime={skill.latest_version.created_at}>{latestVersionCreated}</time>
                    </span>
                  ) : null}
                </Fact>
              ) : null}
              {published ? (
                <Fact label="Published">
                  <time dateTime={skill.published_at ?? undefined}>{published}</time>
                </Fact>
              ) : null}
              {created ? (
                <Fact label="Created">
                  <time dateTime={skill.created_at}>{created}</time>
                </Fact>
              ) : null}
              {updated ? (
                <Fact label="Updated">
                  <time dateTime={skill.updated_at}>{updated}</time>
                </Fact>
              ) : null}
            </dl>
          </aside>
        </header>

        <div className={styles.sections}>
          <MetadataSection skill={skill} />
          <SourcesSection sources={skill.sources} />
          <VersionsSection versions={versions} sources={skill.sources} />
        </div>
      </div>
    </div>
  );
}
