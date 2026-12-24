"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { PublicSkillListItem, PublicSkillListResponse } from "@tsumu/contracts";
import {
  SKILL_PAGE_LIMIT,
  SORT_OPTIONS,
  buildSkillDetailHref,
  hasActiveFilters,
  type ExploreSort,
  type ExploreState,
  type SkillListQuery,
} from "@/lib/explore-state";
import { fetchPublicSkills, isAbortError } from "@/lib/registry-client";
import { formatSourceProvider, pluralize, shortHash } from "@/lib/format";
import { EmptyState } from "@/components/ui/states";
import styles from "./explore.module.css";

interface PageBucket {
  items: PublicSkillListItem[];
  nextCursor: string | null;
  hasMore: boolean;
}

function getStars(item: PublicSkillListItem): number {
  // Phase 1 registry records do not yet include live GitHub star counts.
  const maybe = (item as unknown as { github_stars?: number | null }).github_stars;
  return typeof maybe === "number" && Number.isFinite(maybe) ? maybe : -1;
}

function sortItems(items: PublicSkillListItem[], sort: ExploreSort): PublicSkillListItem[] {
  const copy = [...items];
  if (sort === "name") {
    return copy.sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sort === "newest") {
    return copy.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  }
  // Default: GitHub stars (descending), then newest updated
  return copy.sort((a, b) => {
    const diff = getStars(b) - getStars(a);
    if (diff !== 0) return diff;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });
}

export function SkillResults({
  initialResponse,
  query,
  state,
  fromHref,
}: {
  initialResponse: PublicSkillListResponse;
  query: SkillListQuery;
  state: ExploreState;
  fromHref: string;
}) {
  const [sort, setSort] = useState<ExploreSort>(state.sort ?? "stars");
  const [pages, setPages] = useState<PageBucket[]>([
    {
      items: initialResponse.items,
      nextCursor: initialResponse.page.has_more ? initialResponse.page.next_cursor : null,
      hasMore: Boolean(initialResponse.page.has_more && initialResponse.page.next_cursor),
    },
  ]);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeBucket = pages[currentPage - 1] ?? pages[0]!;
  const sortedItems = useMemo(
    () => sortItems(activeBucket.items, sort),
    [activeBucket.items, sort],
  );
  const hasAnyStars = useMemo(
    () => activeBucket.items.some((item) => getStars(item) >= 0),
    [activeBucket.items],
  );
  const totalLoadedPages = pages.length;
  const lastBucket = pages[pages.length - 1]!;
  const canLoadNext = Boolean(lastBucket.hasMore && lastBucket.nextCursor);

  async function goToPage(targetPage: number) {
    if (targetPage < 1 || isLoading) return;
    if (targetPage <= pages.length) {
      setCurrentPage(targetPage);
      setError(null);
      return;
    }

    // Fetch next sequential page using the last loaded cursor
    if (!lastBucket.hasMore || !lastBucket.nextCursor) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchPublicSkills(
        { ...query, limit: query.limit ?? SKILL_PAGE_LIMIT, cursor: lastBucket.nextCursor },
        { signal: controller.signal },
      );
      const seenIds = new Set(pages.flatMap((bucket) => bucket.items.map((item) => item.id)));
      const uniqueItems = response.items.filter((item) => !seenIds.has(item.id));
      const nextBucket: PageBucket = {
        items: uniqueItems,
        nextCursor: response.page.has_more ? response.page.next_cursor : null,
        hasMore: Boolean(response.page.has_more && response.page.next_cursor),
      };
      setPages((prev) => [...prev, nextBucket]);
      setCurrentPage(pages.length + 1);
    } catch (caught) {
      if (isAbortError(caught)) return;
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : "The registry is unavailable right now.",
      );
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  const pageNumbers = Array.from({ length: totalLoadedPages }, (_, i) => i + 1);

  return (
    <div className="skill-results">
      <div className={styles.toolbar}>
        <p className={styles.statusText} role="status" aria-live="polite">
          {isLoading
            ? "Loading page…"
            : `# ${pluralize(sortedItems.length, "skill")} on page ${currentPage}${
                sort === "stars" && !hasAnyStars && sortedItems.length > 0
                  ? " (star counts pending; ordered by recent)"
                  : ""
              }`}
        </p>

        <div className={styles.sortControl}>
          <label htmlFor="explore-sort" className={styles.sortLabel}>
            Sort by
          </label>
          <select
            id="explore-sort"
            className={styles.sortSelect}
            value={sort}
            onChange={(event) => setSort(event.target.value as ExploreSort)}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {sortedItems.length === 0 ? (
        hasActiveFilters(state) ? (
          <EmptyState
            title="No skills match these filters"
            description="Try a broader search, remove a filter, or start again from the full public registry."
            action={
              <Link className="btn btn--secondary" href="/explore">
                Clear all filters
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="No public skills yet"
            description="Published skills will appear here when the registry has public entries."
            action={
              <Link className="btn btn--secondary" href="/docs">
                Read the API reference
              </Link>
            }
          />
        )
      ) : (
        <ul className={styles.grid} aria-label="Skill results">
          {sortedItems.map((item) => {
            const detailHref = buildSkillDetailHref(item.canonical_id, fromHref);
            const provider = item.primary_source
              ? formatSourceProvider(item.primary_source.provider)
              : "Unknown source";
            const stars = getStars(item);
            const badgeText = stars >= 0 ? `★ ${stars}` : item.name.slice(0, 2).toUpperCase();
            return (
              <li key={item.id} className={styles.card}>
                <Link href={detailHref} className={styles.cardLink}>
                  <div className={styles.cardTop}>
                    <div className={styles.cardTitleGroup}>
                      <h3 className={styles.cardTitle}>{item.name}</h3>
                      <span className={styles.cardCanonical}>{item.canonical_id}</span>
                    </div>
                    <span className={styles.cardBadge} aria-hidden="true">
                      {badgeText}
                    </span>
                  </div>

                  <p className={styles.cardDesc}>{item.description}</p>

                  {item.tags.length > 0 ? (
                    <ul className={styles.cardTags} aria-label="Tags">
                      {item.tags.slice(0, 4).map((tag) => (
                        <li key={tag} className={styles.cardTag}>
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <dl className={styles.cardMeta}>
                    <div className={styles.cardMetaRow}>
                      <dt className={styles.cardMetaKey}>source</dt>
                      <dd className={styles.cardMetaVal}>{provider}</dd>
                    </div>
                    <div className={styles.cardMetaRow}>
                      <dt className={styles.cardMetaKey}>license</dt>
                      <dd className={styles.cardMetaVal}>
                        {item.license_declared ?? "undeclared"}
                      </dd>
                    </div>
                    <div className={styles.cardMetaRow}>
                      <dt className={styles.cardMetaKey}>version</dt>
                      <dd className={styles.cardMetaVal}>
                        {item.latest_version ? item.latest_version.version_label : "none"}
                        {item.primary_source?.ref_value
                          ? ` (${shortHash(item.primary_source.ref_value, 7)})`
                          : ""}
                      </dd>
                    </div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {error ? (
        <div className={styles.errorBox} role="alert">
          <span>Could not load page. {error}</span>
          <button
            className={styles.pageBtn}
            type="button"
            onClick={() => void goToPage(pages.length + 1)}
            disabled={isLoading || !canLoadNext}
          >
            Retry
          </button>
        </div>
      ) : null}

      {sortedItems.length > 0 || totalLoadedPages > 1 ? (
        <nav className={styles.pagination} aria-label="Pagination">
          <button
            type="button"
            className={styles.pageBtn}
            onClick={() => void goToPage(currentPage - 1)}
            disabled={currentPage <= 1 || isLoading}
          >
            Prev
          </button>

          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              className={`${styles.pageBtn} ${num === currentPage ? styles.pageBtnActive : ""}`}
              aria-current={num === currentPage ? "page" : undefined}
              onClick={() => void goToPage(num)}
              disabled={isLoading}
            >
              {num}
            </button>
          ))}

          {canLoadNext ? (
            <span className={styles.pageEllipsis} aria-hidden="true">
              ...
            </span>
          ) : null}

          <button
            type="button"
            className={styles.pageBtn}
            onClick={() => void goToPage(currentPage + 1)}
            disabled={isLoading || (currentPage === totalLoadedPages && !canLoadNext)}
          >
            {isLoading ? "Loading…" : "Next"}
          </button>
        </nav>
      ) : null}
    </div>
  );
}
