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
import { ArrowLeftIcon, ExternalLinkIcon } from "@/components/ui/icons";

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
    <a className="external-link" href={href} target="_blank" rel="noopener noreferrer">
      <span>{children}</span>
      <ExternalLinkIcon />
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="fact-list__item">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function SourcesSection({ sources }: { sources: PublicSkillDetail["sources"] }) {
  return (
    <section className="detail-section" aria-labelledby="sources-heading">
      <h2 id="sources-heading">Sources</h2>
      {sources.length === 0 ? (
        <p className="detail-empty">No active sources are listed for this skill.</p>
      ) : (
        <ol className="source-list">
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
    <li className="source-item">
      <article>
        <div className="source-item__head">
          <h3>{formatSourceProvider(source.provider)}</h3>
          {source.is_primary ? <span className="badge badge--accent">Primary source</span> : null}
        </div>
        {sourceUrl ? (
          <ExternalTextLink href={sourceUrl}>{displayUrl(sourceUrl)}</ExternalTextLink>
        ) : null}
        <dl className="detail-meta">
          {repositoryUrl ? (
            <Fact label="Repository">
              <ExternalTextLink href={repositoryUrl}>{displayUrl(repositoryUrl)}</ExternalTextLink>
            </Fact>
          ) : null}
          {source.directory_path ? (
            <Fact label="Directory">
              <code>{source.directory_path}</code>
            </Fact>
          ) : null}
          <Fact label="Reference">
            {source.ref_type}
            {source.ref_value ? (
              <>
                {" "}
                <code>{source.ref_value}</code>
              </>
            ) : null}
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
    <section className="detail-section" aria-labelledby="versions-heading">
      <h2 id="versions-heading">Versions</h2>
      {versions.length === 0 ? (
        <p className="detail-empty">No versions are listed for this skill.</p>
      ) : (
        <ol className="version-list">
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
    <li className="version-item">
      <article>
        <div className="version-item__head">
          <h3 className="mono">{version.version_label}</h3>
          {version.is_immutable ? <span className="badge badge--accent">Immutable</span> : null}
        </div>
        <dl className="detail-meta">
          <Fact label="Kind">{formatVersionKind(version.version_kind)}</Fact>
          {linkedSource ? (
            <Fact label="Source">
              {formatSourceProvider(linkedSource.provider)}
              {linkedSource.directory_path ? (
                <>
                  {" "}
                  <code>{linkedSource.directory_path}</code>
                </>
              ) : null}
            </Fact>
          ) : null}
          {created ? (
            <Fact label="Created">
              <time dateTime={version.created_at}>{created}</time>
            </Fact>
          ) : null}
          {version.source_commit_sha ? (
            <Fact label="Commit SHA">
              <code className="hash">{version.source_commit_sha}</code>
            </Fact>
          ) : null}
          {version.content_sha256 ? (
            <Fact label="Content SHA-256">
              <code className="hash">{version.content_sha256}</code>
            </Fact>
          ) : null}
        </dl>
        {version.release_notes ? (
          <div className="release-notes">
            <h4>Release notes</h4>
            <p>{version.release_notes}</p>
          </div>
        ) : null}
        {manifestKeys.length > 0 ? (
          <details className="manifest">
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
    <section className="detail-section" aria-labelledby="metadata-heading">
      <h2 id="metadata-heading">Declared metadata</h2>
      {!hasAny ? (
        <p className="detail-empty">No additional metadata is declared for this skill.</p>
      ) : (
        <dl className="detail-meta">
          {skill.compatibility ? <Fact label="Compatibility">{skill.compatibility}</Fact> : null}
          {entries.map(([key, value]) => (
            <Fact key={key} label={key}>
              <span className="detail-text-value">{value}</span>
            </Fact>
          ))}
          {skill.allowed_tools ? (
            <Fact label="Allowed tools">
              <pre className="code-block">{skill.allowed_tools}</pre>
            </Fact>
          ) : null}
        </dl>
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
    <div className="detail-page">
      <div className="container">
        <header className="detail-head">
          <Link className="back-link" href={backHref}>
            <ArrowLeftIcon />
            <span>{backLabel}</span>
          </Link>

          <div className="detail-head__main">
            <p className="detail-identity mono">
              {skill.namespace}/{skill.slug}
            </p>
            <div className="detail-title-row">
              <h1>{skill.name}</h1>
              {skill.status === "deprecated" ? (
                <span className="badge badge--warning">Deprecated</span>
              ) : null}
            </div>
            <p className="detail-description">{skill.description}</p>
            <TagLinks tags={skill.tags} ariaLabel="Skill tags" />
          </div>

          <aside className="detail-aside" aria-labelledby="registry-details-heading">
            <h2 id="registry-details-heading">Registry details</h2>
            <dl className="fact-list">
              <Fact label="Namespace">
                <span className="mono">{skill.namespace}</span>
              </Fact>
              <Fact label="Publisher">
                {skill.publisher ? (
                  <>
                    <span>{skill.publisher.display_name}</span>
                    <span className="fact-list__sub">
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
                {skill.license_declared ?? "Not declared"}
                {skill.license_declared ? (
                  <span className="fact-list__note">
                    Declared metadata. Tsumu has not independently verified this license.
                  </span>
                ) : null}
              </Fact>
              {skill.latest_version ? (
                <Fact label="Latest version">
                  <span className="mono">{skill.latest_version.version_label}</span>
                  {latestVersionCreated ? (
                    <span className="fact-list__sub">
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

        <div className="detail-sections">
          <MetadataSection skill={skill} />
          <SourcesSection sources={skill.sources} />
          <VersionsSection versions={versions} sources={skill.sources} />
        </div>
      </div>
    </div>
  );
}
