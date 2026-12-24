"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buildExploreHrefWithQuery, type ExploreState } from "@/lib/explore-state";
import { SearchIcon } from "@/components/ui/icons";

export function ExploreSearchForm({ state }: { state: ExploreState }) {
  const router = useRouter();
  const [value, setValue] = useState(state.q ?? "");
  const [isPending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const href = buildExploreHrefWithQuery(state, value);
    startTransition(() => {
      router.push(href);
    });
  }

  return (
    <form className="explore-search" role="search" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="explore-search-input">Search skills</label>
        <div className="explore-search__control">
          <span className="explore-search__icon">
            <SearchIcon />
          </span>
          <input
            id="explore-search-input"
            name="q"
            type="search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Name or description"
            maxLength={200}
            autoComplete="off"
            enterKeyHint="search"
          />
          <button className="btn btn--primary" type="submit" disabled={isPending}>
            {isPending ? "Searching…" : "Search"}
          </button>
        </div>
        <p className="field__help">Full-text search across skill names and descriptions.</p>
      </div>
    </form>
  );
}
