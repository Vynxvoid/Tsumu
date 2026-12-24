"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SourceProvider, TagSummary } from "@tsumu/contracts";
import {
  SOURCE_OPTIONS,
  buildExploreHref,
  hasActiveFilters,
  type ExploreState,
} from "@/lib/explore-state";
import { ChevronDownIcon, FilterIcon } from "@/components/ui/icons";

type OfferedTag = { slug: string; label: string; count?: number };

function isSourceProvider(value: string): value is SourceProvider {
  return SOURCE_OPTIONS.some((option) => option.value === value);
}

export function ExploreFiltersForm({
  state,
  tags,
  tagsUnavailable,
}: {
  state: ExploreState;
  tags: TagSummary[];
  tagsUnavailable: boolean;
}) {
  const router = useRouter();
  const panelId = useId();
  const [tagSelection, setTagSelection] = useState<string[]>(state.tags);
  const [source, setSource] = useState<string>(state.source ?? "");
  const [namespace, setNamespace] = useState(state.namespace ?? "");
  const [license, setLicense] = useState(state.license ?? "");
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const offeredTags: OfferedTag[] = tags
    .filter((tag) => tag.skill_count > 0 || state.tags.includes(tag.slug))
    .map((tag) => ({ slug: tag.slug, label: tag.label, count: tag.skill_count }));
  for (const activeTag of state.tags) {
    if (!offeredTags.some((tag) => tag.slug === activeTag)) {
      offeredTags.push({ slug: activeTag, label: activeTag });
    }
  }

  function toggleTag(slug: string) {
    setTagSelection((current) =>
      current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug],
    );
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedNamespace = namespace.trim();
    const trimmedLicense = license.trim();
    const next: ExploreState = {
      tags: tagSelection,
      ...(state.q ? { q: state.q } : {}),
      ...(trimmedNamespace ? { namespace: trimmedNamespace } : {}),
      ...(isSourceProvider(source) ? { source } : {}),
      ...(trimmedLicense ? { license: trimmedLicense } : {}),
    };
    startTransition(() => {
      router.push(buildExploreHref(next));
    });
  }

  return (
    <div className="filters">
      <button
        className="filters__toggle"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        <FilterIcon />
        <span>Filters</span>
        <ChevronDownIcon className={open ? "filters__chevron is-open" : "filters__chevron"} />
      </button>
      <form
        id={panelId}
        className={open ? "filters__panel" : "filters__panel is-collapsed"}
        onSubmit={onSubmit}
      >
        <div className="filters__head">
          <h2>Filter skills</h2>
          {hasActiveFilters(state) ? (
            <Link className="text-link" href="/explore">
              Clear all
            </Link>
          ) : null}
        </div>

        <fieldset className="filter-group">
          <legend>Tag</legend>
          <p className="field__help">Matches skills with any selected tag.</p>
          {tagsUnavailable ? (
            <p className="filter-note" role="status">
              Tags are unavailable right now. The other filters still work.
            </p>
          ) : offeredTags.length === 0 ? (
            <p className="filter-note">No public tags yet.</p>
          ) : (
            <div className="filter-tags">
              {offeredTags.map((tag) => (
                <label className="filter-tag" key={tag.slug}>
                  <input
                    type="checkbox"
                    name="tag"
                    value={tag.slug}
                    checked={tagSelection.includes(tag.slug)}
                    onChange={() => toggleTag(tag.slug)}
                  />
                  <span className="filter-tag__label">{tag.label}</span>
                  {tag.count !== undefined ? (
                    <span className="filter-tag__count">{tag.count}</span>
                  ) : null}
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <div className="filter-group">
          <label htmlFor="filter-source">Source provider</label>
          <select
            id="filter-source"
            name="source"
            value={source}
            onChange={(event) => setSource(event.target.value)}
          >
            <option value="">Any source</option>
            {SOURCE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <label htmlFor="filter-namespace">Namespace</label>
          <input
            id="filter-namespace"
            name="namespace"
            type="text"
            value={namespace}
            onChange={(event) => setNamespace(event.target.value)}
            maxLength={80}
            autoComplete="off"
            placeholder="acme"
            aria-describedby="filter-namespace-help"
          />
          <p className="field__help" id="filter-namespace-help">
            Exact namespace match.
          </p>
        </div>

        <div className="filter-group">
          <label htmlFor="filter-license">Declared license</label>
          <input
            id="filter-license"
            name="license"
            type="text"
            value={license}
            onChange={(event) => setLicense(event.target.value)}
            maxLength={255}
            autoComplete="off"
            placeholder="MIT"
            aria-describedby="filter-license-help"
          />
          <p className="field__help" id="filter-license-help">
            Exact declared license value.
          </p>
        </div>

        <div className="filters__actions">
          <button className="btn btn--secondary" type="submit" disabled={isPending}>
            {isPending ? "Applying…" : "Apply filters"}
          </button>
        </div>
      </form>
    </div>
  );
}
