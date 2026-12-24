"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PublicSkillListResponse } from "@tsumu/contracts";
import {
  SKILL_PAGE_LIMIT,
  hasActiveFilters,
  type ExploreState,
  type SkillListQuery,
} from "@/lib/explore-state";
import { fetchPublicSkills, isAbortError } from "@/lib/registry-client";
import { pluralize } from "@/lib/format";
import { SkillList } from "@/components/skills/skill-list";
import { EmptyState } from "@/components/ui/states";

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
  const [items, setItems] = useState(initialResponse.items);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialResponse.page.has_more ? initialResponse.page.next_cursor : null,
  );
  const [hasMore, setHasMore] = useState(
    initialResponse.page.has_more && Boolean(initialResponse.page.next_cursor),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seenIdsRef = useRef(new Set(initialResponse.items.map((item) => item.id)));
  const seenCursorsRef = useRef(new Set<string>());
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function loadMore() {
    if (isLoading || !nextCursor) return;
    if (seenCursorsRef.current.has(nextCursor)) {
      setError("The registry returned a repeated pagination cursor.");
      setHasMore(false);
      return;
    }

    const requestCursor = nextCursor;
    seenCursorsRef.current.add(requestCursor);
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetchPublicSkills(
        { ...query, limit: query.limit ?? SKILL_PAGE_LIMIT, cursor: requestCursor },
        { signal: controller.signal },
      );
      const newItems = response.items.filter((item) => !seenIdsRef.current.has(item.id));
      for (const item of newItems) seenIdsRef.current.add(item.id);

      if (response.page.has_more && newItems.length === 0) {
        setHasMore(false);
        setNextCursor(null);
        setError(
          "The registry returned a page with no new skills. No further results were loaded.",
        );
        return;
      }

      const followingCursor = response.page.has_more ? response.page.next_cursor : null;
      setItems((current) => [...current, ...newItems]);
      setHasMore(Boolean(response.page.has_more && followingCursor));
      setNextCursor(followingCursor);
    } catch (caught) {
      if (isAbortError(caught)) return;
      seenCursorsRef.current.delete(requestCursor);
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

  return (
    <div className="skill-results">
      <p className="results-status" role="status" aria-live="polite">
        {isLoading ? "Loading more skills…" : pluralize(items.length, "skill") + " shown"}
      </p>

      {items.length === 0 ? (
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
        <SkillList items={items} fromHref={fromHref} />
      )}

      {error ? (
        <div className="load-error" role="alert">
          <p>Could not load more skills. {error}</p>
          <button
            className="btn btn--secondary"
            type="button"
            onClick={() => void loadMore()}
            disabled={isLoading || !nextCursor}
          >
            Try again
          </button>
        </div>
      ) : null}

      {hasMore && !error ? (
        <div className="load-more">
          <button
            className="btn btn--secondary"
            type="button"
            onClick={() => void loadMore()}
            disabled={isLoading}
            aria-busy={isLoading}
          >
            {isLoading ? "Loading…" : "Load more skills"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
