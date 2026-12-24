// @vitest-environment jsdom
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PublicSkillListResponse, TagSummary } from "@tsumu/contracts";
import { ThemeControl } from "@/components/theme/theme-control";
import { ExploreSearchForm } from "@/components/explore/explore-search-form";
import { ExploreFiltersForm } from "@/components/explore/explore-filters-form";
import { SkillResults } from "@/components/explore/skill-results";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "@/lib/theme";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const tags: TagSummary[] = [
  { slug: "testing", label: "Testing", skill_count: 2 },
  { slug: "nextjs", label: "Nextjs", skill_count: 1 },
  { slug: "empty-tag", label: "Empty tag", skill_count: 0 },
];

const makeItem = (index: number) => ({
  id: `11111111-1111-4111-8111-11111111111${index}`,
  canonical_id: `acme/hello-skill-${index}`,
  name: `hello-skill-${index}`,
  description: `A hello skill number ${index}.`,
  status: "published" as const,
  license_declared: "MIT",
  compatibility: "Node 24+",
  tags: ["testing"],
  latest_version: {
    version_label: "1.0.0",
    version_kind: "semver" as const,
    is_immutable: true,
  },
  primary_source: {
    provider: "github" as const,
    source_url: "https://github.com/example/repo",
    repository_url: "https://github.com/example/repo",
    directory_path: "skills/hello",
    ref_type: "commit" as const,
    ref_value: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  },
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
});

function mockMatchMedia(matches = false) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const mediaQueryList = {
    matches,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: (_event: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_event: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => mediaQueryList),
  );
  return { mediaQueryList, listeners };
}

beforeEach(() => {
  pushMock.mockReset();
  window.localStorage.clear();
  document.documentElement.dataset.theme = "";
  document.documentElement.style.colorScheme = "";
  mockMatchMedia(false);
});

describe("ThemeControl", () => {
  it("starts on system default, toggles between light and dark without persisting", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ThemeControl />);

    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("light"));

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

    await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

    // Next time the app opens, it returns to the system default (dark in this mock).
    mockMatchMedia(true);
    unmount();
    render(<ThemeControl />);
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("follows system preference changes before a manual toggle", async () => {
    const { listeners, mediaQueryList } = mockMatchMedia(false);
    render(<ThemeControl />);
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("light"));

    mediaQueryList.matches = true;
    for (const listener of listeners) {
      listener({ matches: true } as MediaQueryListEvent);
    }
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("runs the pre-paint theme script using the system default", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    mockMatchMedia(false);
    new Function(THEME_INIT_SCRIPT)();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });
});

describe("Explore search and filters", () => {
  it("submits search queries while preserving active filters", async () => {
    const user = userEvent.setup();
    render(<ExploreSearchForm state={{ q: "old", tags: ["testing"] }} />);

    const input = screen.getByLabelText("Search skills");
    await user.clear(input);
    await user.type(input, "hello");
    await user.click(screen.getByRole("button", { name: "Search" }));

    expect(pushMock).toHaveBeenCalledWith("/explore?q=hello&tag=testing");
  });

  it("builds a complete URL from tag, source, namespace, and license filters", async () => {
    const user = userEvent.setup();
    render(
      <ExploreFiltersForm
        state={{ q: "hello", tags: ["testing"] }}
        tags={tags}
        tagsUnavailable={false}
      />,
    );

    expect(screen.queryByText("Empty tag")).toBeNull();
    await user.click(screen.getByRole("checkbox", { name: /Nextjs/ }));
    await user.selectOptions(screen.getByLabelText("Source provider"), "github");
    await user.type(screen.getByLabelText("Namespace"), "acme");
    await user.type(screen.getByLabelText("Declared license"), "MIT");
    await user.click(screen.getByRole("button", { name: "Apply filters" }));

    expect(pushMock).toHaveBeenCalledWith(
      "/explore?q=hello&tag=testing&tag=nextjs&namespace=acme&source=github&license=MIT",
    );
  });

  it("shows tag-unavailable messaging without disabling other filters", () => {
    render(<ExploreFiltersForm state={{ tags: [] }} tags={[]} tagsUnavailable />);
    expect(screen.getByRole("status").textContent).toContain("Tags are unavailable");
    expect(screen.getByLabelText("Source provider")).toBeTruthy();
  });
});

describe("SkillResults pagination states", () => {
  const baseResponse: PublicSkillListResponse = {
    items: [makeItem(1)],
    page: { limit: 20, has_more: true, next_cursor: "cursor-1" },
  };

  it("loads the next cursor page, dedupes repeated items, and appends new items", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [makeItem(1), makeItem(2)],
          page: { limit: 20, has_more: false, next_cursor: null },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <SkillResults
        initialResponse={baseResponse}
        query={{ limit: 20 }}
        state={{ tags: [] }}
        fromHref="/explore"
      />,
    );

    expect(screen.getAllByRole("link", { name: /hello-skill-1/ })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: /hello-skill-2/ })).toHaveLength(1),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as [string])[0]).toContain("limit=20&cursor=cursor-1");
    expect(screen.getByRole("button", { name: "2" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("status").textContent).toContain("1 skill on page 2");

    // Navigate back to cached page 1 without refetching
    await user.click(screen.getByRole("button", { name: "1" }));
    expect(screen.getAllByRole("link", { name: /hello-skill-1/ })).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows a retryable error instead of an empty state when loading more fails", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "boom" } }), {
          status: 500,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [makeItem(2)],
            page: { limit: 20, has_more: false, next_cursor: null },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <SkillResults
        initialResponse={baseResponse}
        query={{ limit: 20 }}
        state={{ tags: [] }}
        fromHref="/explore"
      />,
    );

    await user.click(screen.getByRole("button", { name: "Next" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The registry is unavailable right now.");
    expect(screen.getByRole("link", { name: /hello-skill-1/ })).toBeTruthy();
    expect(screen.queryByText("No public skills yet")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByRole("link", { name: /hello-skill-2/ })).toBeTruthy());
  });

  it("renders an honest empty state for both unfiltered and filtered queries", () => {
    const empty: PublicSkillListResponse = {
      items: [],
      page: { limit: 20, has_more: false, next_cursor: null },
    };
    const { unmount } = render(
      <SkillResults
        initialResponse={empty}
        query={{ limit: 20 }}
        state={{ tags: [] }}
        fromHref="/explore"
      />,
    );
    expect(screen.getByText("No public skills yet")).toBeTruthy();

    unmount();
    render(
      <SkillResults
        initialResponse={empty}
        query={{ limit: 20, tags: ["testing"] }}
        state={{ tags: ["testing"] }}
        fromHref="/explore?tag=testing"
      />,
    );
    expect(screen.getByText("No skills match these filters")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Clear all filters" }).getAttribute("href")).toBe(
      "/explore",
    );
  });
});
