import type { PublisherType, SourceProvider, VersionKind } from "@tsumu/contracts";

const SOURCE_LABELS: Record<SourceProvider, string> = {
  skills_sh: "skills.sh",
  github: "GitHub",
  community: "Community",
  manual: "Manual",
  other: "Other",
};

const PUBLISHER_LABELS: Record<PublisherType, string> = {
  community: "Community publisher",
  organization: "Organization",
  upstream: "Upstream publisher",
  tsumu: "Tsumu",
};

const VERSION_KIND_LABELS: Record<VersionKind, string> = {
  semver: "Semantic version",
  commit: "Commit",
  snapshot: "Snapshot",
  unknown: "Unknown kind",
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export function formatSourceProvider(provider: SourceProvider | string): string {
  return SOURCE_LABELS[provider as SourceProvider] ?? provider;
}

export function formatPublisherType(publisherType: PublisherType | string): string {
  return PUBLISHER_LABELS[publisherType as PublisherType] ?? publisherType;
}

export function formatVersionKind(kind: VersionKind | string): string {
  return VERSION_KIND_LABELS[kind as VersionKind] ?? kind;
}

export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return dateFormatter.format(date);
}

export function safeHttpUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function displayUrl(value: string): string {
  try {
    const url = new URL(value);
    const path = url.pathname === "/" ? "" : url.pathname;
    const label = `${url.hostname.replace(/^www\./, "")}${path}`;
    return label.length > 64 ? `${label.slice(0, 61)}…` : label;
  } catch {
    return value;
  }
}

export function shortHash(value: string, length = 12): string {
  return value.length > length ? `${value.slice(0, length)}…` : value;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
