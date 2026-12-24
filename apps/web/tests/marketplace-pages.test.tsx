// @vitest-environment jsdom
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type {
  PublicSkillDetail,
  PublicSkillListResponse,
  PublicSkillVersion,
  TagSummary,
} from "@tsumu/contracts";

const routerPush = vi.fn();
const notFoundMock = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush }),
  notFound: () => notFoundMock(),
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

vi.mock("@/lib/registry", () => {
  class RegistryNotFoundError extends Error {
    constructor() {
      super("not found");
      this.name = "RegistryNotFoundError";
    }
  }
  class RegistryUnavailableError extends Error {
    constructor() {
      super("unavailable");
      this.name = "RegistryUnavailableError";
    }
  }
  return {
    RegistryNotFoundError,
    RegistryUnavailableError,
    searchPublicSkills: vi.fn(),
    listPublicTags: vi.fn(),
    getPublicSkillDetail: vi.fn(),
    getPublicSkillVersions: vi.fn(),
    getSkillPageData: vi.fn(),
  };
});

import HomePage from "@/app/(marketplace)/page";
import ExplorePage from "@/app/(marketplace)/explore/page";
import SkillDetailPage, {
  generateMetadata as generateSkillMetadata,
} from "@/app/(marketplace)/skills/[namespace]/[slug]/page";
import {
  RegistryNotFoundError,
  getPublicSkillDetail,
  getSkillPageData,
  listPublicTags,
  searchPublicSkills,
} from "@/lib/registry";

const searchMock = vi.mocked(searchPublicSkills);
const tagsMock = vi.mocked(listPublicTags);
const detailMock = vi.mocked(getPublicSkillDetail);
const pageDataMock = vi.mocked(getSkillPageData);

const skillListItem = {
  id: "11111111-1111-4111-8111-111111111111",
  canonical_id: "acme/hello-skill",
  name: "hello-skill",
  description: "A hello world skill for testing search and registry.",
  status: "published" as const,
  license_declared: "MIT",
  compatibility: "Node 24+",
  tags: ["testing", "nextjs"],
  latest_version: {
    version_label: "1.2.0",
    version_kind: "semver" as const,
    is_immutable: true,
  },
  primary_source: {
    provider: "github" as const,
    source_url: "https://github.com/example/repo/tree/aaaaaaaa/skills/hello-skill",
    repository_url: "https://github.com/example/repo",
    directory_path: "skills/hello-skill",
    ref_type: "commit" as const,
    ref_value: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  },
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
};

const listResponse: PublicSkillListResponse = {
  items: [skillListItem],
  page: { limit: 20, has_more: true, next_cursor: "cursor-1" },
};

const publicTags: TagSummary[] = [
  { slug: "testing", label: "Testing", skill_count: 3 },
  { slug: "unused", label: "Unused", skill_count: 0 },
];

const skillDetail: PublicSkillDetail = {
  id: skillListItem.id,
  canonical_id: "acme/hello-skill",
  namespace: "acme",
  slug: "hello-skill",
  name: "hello-skill",
  description: "A hello world skill for testing search and registry.",
  status: "published",
  license_declared: "MIT",
  compatibility: "Node 24+",
  metadata: { category: "testing", owner: "platform" },
  allowed_tools: "Read Write",
  raw_frontmatter: { name: "hello-skill" },
  publisher: {
    slug: "acme",
    display_name: "Acme Publisher",
    publisher_type: "organization",
    homepage_url: "https://example.com/acme",
  },
  tags: ["testing", "nextjs"],
  sources: [
    {
      id: "22222222-2222-4222-8222-222222222222",
      provider: "github",
      source_url: "https://github.com/example/repo/tree/aaaaaaaa/skills/hello-skill",
      repository_url: "https://github.com/example/repo",
      directory_path: "skills/hello-skill",
      ref_type: "commit",
      ref_value: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      is_primary: true,
      is_active: true,
      last_seen_at: "2026-01-03T00:00:00.000Z",
      created_at: "2026-01-01T00:00:00.000Z",
    },
  ],
  latest_version: {
    version_label: "1.2.0",
    version_kind: "semver",
    is_immutable: true,
    created_at: "2026-01-02T00:00:00.000Z",
  },
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
  published_at: "2026-01-02T00:00:00.000Z",
};

const versions: PublicSkillVersion[] = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    version_label: "1.2.0",
    version_kind: "semver",
    source_id: "22222222-2222-4222-8222-222222222222",
    source_commit_sha: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    content_sha256: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
    is_immutable: true,
    release_notes: "Adds search filters.\nNo breaking changes.",
    manifest: { entry: "SKILL.md", files: 2 },
    created_at: "2026-01-02T00:00:00.000Z",
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  searchMock.mockReset();
  tagsMock.mockReset();
  detailMock.mockReset();
  pageDataMock.mockReset();
  notFoundMock.mockClear();
  routerPush.mockReset();
});

describe("Homepage", () => {
  it("renders real registry skills, tags, and search entry points", async () => {
    searchMock.mockResolvedValue(listResponse);
    tagsMock.mockResolvedValue(publicTags);

    render(await HomePage());

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "One registry for reusable Agent Skills.",
    );
    expect(screen.getByRole("search")).toBeTruthy();
    expect(screen.getByLabelText("Search the registry")).toBeTruthy();
    expect(screen.getByRole("link", { name: /hello-skill/ }).getAttribute("href")).toBe(
      "/skills/acme/hello-skill",
    );
    expect(
      screen.getAllByText("A hello world skill for testing search and registry.").length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Testing/ }).getAttribute("href")).toBe(
      "/explore?tag=testing",
    );
    expect(screen.queryByText("Unused")).toBeNull();
  });

  it("renders honest empty states when the registry has no public entries", async () => {
    searchMock.mockResolvedValue({
      items: [],
      page: { limit: 6, has_more: false, next_cursor: null },
    });
    tagsMock.mockResolvedValue([]);

    render(await HomePage());

    expect(screen.getByText("No published skills yet")).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Interactive ASCII rendering of the Tsumu logo mark" }),
    ).toBeTruthy();
    expect(screen.queryByText(/Registry database is unavailable/i)).toBeNull();
  });

  it("renders an error state rather than a false empty state when the registry fails", async () => {
    searchMock.mockRejectedValue(new Error("db down"));
    tagsMock.mockRejectedValue(new Error("db down"));

    render(await HomePage());

    expect(screen.getByText("Registry database is unavailable")).toBeTruthy();
    expect(screen.queryByText("No published skills yet")).toBeNull();
  });
});

describe("Explore page", () => {
  it("parses URL search params into the registry query and active filter links", async () => {
    searchMock.mockResolvedValue(listResponse);
    tagsMock.mockResolvedValue(publicTags);

    render(
      await ExplorePage({
        searchParams: Promise.resolve({
          q: " hello ",
          tag: ["testing", "nextjs"],
          namespace: "acme",
          source: "github",
          license: "MIT",
        }),
      }),
    );

    expect(searchMock).toHaveBeenCalledWith({
      q: "hello",
      tags: ["testing", "nextjs"],
      namespace: "acme",
      source: "github",
      license: "MIT",
      limit: 20,
    });
    expect(screen.getByText("Search: “hello”")).toBeTruthy();
    expect(screen.getByText("Tag: testing")).toBeTruthy();
    expect(screen.getByText("Tag: nextjs")).toBeTruthy();
    expect(screen.getByText("Source: GitHub")).toBeTruthy();
    expect(screen.getByText("License: MIT")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Remove tag filter testing" }).getAttribute("href"),
    ).toBe("/explore?q=hello&tag=nextjs&namespace=acme&source=github&license=MIT");
    expect(screen.getByRole("link", { name: "hello-skill" }).getAttribute("href")).toContain(
      "/skills/acme/hello-skill?from=",
    );
  });

  it("throws registry failures to the error boundary instead of showing an empty state", async () => {
    searchMock.mockRejectedValue(new Error("registry failed"));
    tagsMock.mockResolvedValue(publicTags);

    await expect(ExplorePage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      "registry failed",
    );
  });

  it("keeps skills visible when only the tags request fails", async () => {
    searchMock.mockResolvedValue(listResponse);
    tagsMock.mockRejectedValue(new Error("tags failed"));

    render(await ExplorePage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("link", { name: "hello-skill" })).toBeTruthy();
    expect(screen.getByText(/Tags are unavailable right now/)).toBeTruthy();
  });
});

describe("Skill detail page", () => {
  const params = Promise.resolve({ namespace: "acme", slug: "hello-skill" });

  it("renders registry fields, sources, versions, and safe external links", async () => {
    pageDataMock.mockResolvedValue({ skill: skillDetail, versions });

    render(
      await SkillDetailPage({
        params,
        searchParams: Promise.resolve({
          from: "/explore?q=hello&tag=testing",
        }),
      }),
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("hello-skill");
    expect(screen.getByText("acme/hello-skill")).toBeTruthy();
    expect(screen.getByText("Acme Publisher")).toBeTruthy();
    expect(
      screen.getByText(/Declared metadata. Tsumu has not independently verified/),
    ).toBeTruthy();
    expect(screen.getByText("Declared metadata")).toBeTruthy();
    expect(screen.getByText("category")).toBeTruthy();
    expect(screen.getByText("testing", { selector: "dd span" })).toBeTruthy();
    expect(screen.getByText("Sources")).toBeTruthy();
    expect(screen.getByText("Primary source")).toBeTruthy();
    expect(screen.getByText("Versions")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "1.2.0" })).toBeTruthy();
    expect(screen.getByText("Release notes")).toBeTruthy();
    expect(screen.getByText(/Adds search filters/)).toBeTruthy();
    expect(screen.getByText("Manifest")).toBeTruthy();

    const externalLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("target") === "_blank");
    expect(externalLinks.length).toBeGreaterThan(0);
    for (const link of externalLinks) {
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
      expect(link.getAttribute("href")).toMatch(/^https:\/\//);
    }
    expect(
      screen.getAllByRole("link", { name: /Back to Explore results/ })[0]?.getAttribute("href"),
    ).toBe("/explore?q=hello&tag=testing");
  });

  it("omits empty optional sections and fields not returned by the API", async () => {
    const minimal: PublicSkillDetail = {
      ...skillDetail,
      license_declared: null,
      compatibility: null,
      metadata: {},
      allowed_tools: null,
      raw_frontmatter: null,
      publisher: null,
      tags: [],
      sources: [],
      latest_version: null,
      published_at: null,
    };
    pageDataMock.mockResolvedValue({ skill: minimal, versions: [] });

    render(
      await SkillDetailPage({
        params: Promise.resolve({ namespace: "acme", slug: "minimal" }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(screen.getByText("No active sources are listed for this skill.")).toBeTruthy();
    expect(screen.getByText("No versions are listed for this skill.")).toBeTruthy();
    expect(screen.getByText("No additional metadata is declared for this skill.")).toBeTruthy();
    expect(screen.queryByText("Publisher site")).toBeNull();
    expect(screen.queryByText("Release notes")).toBeNull();
  });

  it("calls notFound for unknown or hidden skills", async () => {
    pageDataMock.mockRejectedValue(new RegistryNotFoundError());

    await expect(
      SkillDetailPage({
        params: Promise.resolve({ namespace: "acme", slug: "missing" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });

  it("uses the skill name and description for metadata and handles not-found metadata", async () => {
    detailMock.mockResolvedValueOnce(skillDetail);
    const metadata = await generateSkillMetadata({
      params: Promise.resolve({ namespace: "acme", slug: "hello-skill" }),
      searchParams: Promise.resolve({}),
    });
    expect(metadata.title).toBe("hello-skill");
    expect(metadata.description).toBe(skillDetail.description);

    detailMock.mockRejectedValueOnce(new RegistryNotFoundError());
    const missing = await generateSkillMetadata({
      params: Promise.resolve({ namespace: "acme", slug: "missing" }),
      searchParams: Promise.resolve({}),
    });
    expect(missing.title).toBe("Skill not found");
  });
});
