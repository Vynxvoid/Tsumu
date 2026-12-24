import Link from "next/link";
import { buildExploreHref, removeExploreFilter, type ExploreState } from "@/lib/explore-state";
import { formatSourceProvider } from "@/lib/format";
import { CloseIcon } from "@/components/ui/icons";

type Chip = { key: string; label: string; removeLabel: string; href: string };

export function ActiveFilters({ state }: { state: ExploreState }) {
  const chips: Chip[] = [];
  if (state.q) {
    chips.push({
      key: "q",
      label: `Search: “${state.q}”`,
      removeLabel: "Remove search filter",
      href: buildExploreHref(removeExploreFilter(state, { type: "q" })),
    });
  }
  for (const tag of state.tags) {
    chips.push({
      key: `tag-${tag}`,
      label: `Tag: ${tag}`,
      removeLabel: `Remove tag filter ${tag}`,
      href: buildExploreHref(removeExploreFilter(state, { type: "tag", value: tag })),
    });
  }
  if (state.namespace) {
    chips.push({
      key: "namespace",
      label: `Namespace: ${state.namespace}`,
      removeLabel: "Remove namespace filter",
      href: buildExploreHref(removeExploreFilter(state, { type: "namespace" })),
    });
  }
  if (state.source) {
    chips.push({
      key: "source",
      label: `Source: ${formatSourceProvider(state.source)}`,
      removeLabel: "Remove source filter",
      href: buildExploreHref(removeExploreFilter(state, { type: "source" })),
    });
  }
  if (state.license) {
    chips.push({
      key: "license",
      label: `License: ${state.license}`,
      removeLabel: "Remove license filter",
      href: buildExploreHref(removeExploreFilter(state, { type: "license" })),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="active-filters" aria-label="Active filters">
      <span className="active-filters__label">Active filters</span>
      <ul className="active-filters__list">
        {chips.map((chip) => (
          <li key={chip.key}>
            <Link className="filter-chip" href={chip.href} aria-label={chip.removeLabel}>
              <span>{chip.label}</span>
              <CloseIcon />
            </Link>
          </li>
        ))}
      </ul>
      <Link className="text-link active-filters__clear" href="/explore">
        Clear all
      </Link>
    </div>
  );
}
