import Link from "next/link";
import type { PublicSkillListItem } from "@tsumu/contracts";
import { buildExploreHref, buildSkillDetailHref, skillNamespaceSlug } from "@/lib/explore-state";
import { formatDate, formatSourceProvider } from "@/lib/format";

export function TagLinks({
  tags,
  ariaLabel = "Skill tags",
}: {
  tags: string[];
  ariaLabel?: string;
}) {
  if (tags.length === 0) return null;
  return (
    <ul className="tag-list" aria-label={ariaLabel}>
      {tags.map((tag) => (
        <li key={tag}>
          <Link className="tag-chip" href={buildExploreHref({ tags: [tag] })}>
            {tag}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SkillListItem({
  item,
  fromHref,
}: {
  item: PublicSkillListItem;
  fromHref?: string | undefined;
}) {
  const { namespace } = skillNamespaceSlug(item.canonical_id);
  const updated = formatDate(item.updated_at);
  const href = buildSkillDetailHref(item.canonical_id, fromHref);

  return (
    <li className="skill-item">
      <article className="skill-item__article">
        <div className="skill-item__heading">
          <h3 className="skill-item__title">
            <Link href={href}>{item.name}</Link>
          </h3>
          {item.status !== "published" ? (
            <span className="badge badge--warning">
              {item.status === "deprecated" ? "Deprecated" : item.status}
            </span>
          ) : null}
        </div>
        <p className="skill-item__description">{item.description}</p>
        <dl className="skill-meta" aria-label={`${item.name} metadata`}>
          <div className="skill-meta__item">
            <dt>Namespace</dt>
            <dd className="mono">{namespace}</dd>
          </div>
          {item.latest_version ? (
            <div className="skill-meta__item">
              <dt>Version</dt>
              <dd className="mono">{item.latest_version.version_label}</dd>
            </div>
          ) : null}
          {item.primary_source ? (
            <div className="skill-meta__item">
              <dt>Source</dt>
              <dd>{formatSourceProvider(item.primary_source.provider)}</dd>
            </div>
          ) : null}
          {item.license_declared ? (
            <div className="skill-meta__item">
              <dt>Declared license</dt>
              <dd>{item.license_declared}</dd>
            </div>
          ) : null}
          {updated ? (
            <div className="skill-meta__item">
              <dt>Updated</dt>
              <dd>
                <time dateTime={item.updated_at}>{updated}</time>
              </dd>
            </div>
          ) : null}
        </dl>
        <TagLinks tags={item.tags} ariaLabel={`${item.name} tags`} />
      </article>
    </li>
  );
}

export function SkillList({
  items,
  fromHref,
}: {
  items: PublicSkillListItem[];
  fromHref?: string | undefined;
}) {
  return (
    <ol className="skill-list" aria-label="Skills">
      {items.map((item) => (
        <SkillListItem key={item.id} item={item} fromHref={fromHref} />
      ))}
    </ol>
  );
}
