import { describe, expect, it } from "vitest";
import {
  buildExploreHref,
  buildExploreHrefWithQuery,
  buildSkillDetailHref,
  buildSkillListSearchParams,
  canonicalSkillHref,
  hasActiveFilters,
  parseExploreFromParam,
  parseExploreState,
  removeExploreFilter,
} from "@/lib/explore-state";

describe("explore URL state", () => {
  it("parses supported search params and ignores unsupported values", () => {
    const state = parseExploreState({
      q: "  hello world  ",
      tag: ["Testing, nextjs", "testing", "not valid!"],
      namespace: " acme ",
      source: "github",
      license: "MIT",
      limit: "999",
      cursor: "should-not-stick",
    });

    expect(state).toEqual({
      q: "hello world",
      tags: ["testing", "nextjs"],
      namespace: "acme",
      source: "github",
      license: "MIT",
    });
  });

  it("drops invalid source providers and overly long fields", () => {
    const state = parseExploreState({
      q: "x".repeat(201),
      source: "unknown-provider",
      namespace: "x".repeat(81),
      license: "x".repeat(256),
    });

    expect(state).toEqual({ tags: [] });
    expect(hasActiveFilters(state)).toBe(false);
  });

  it("round-trips state through explore URLs", () => {
    const state = {
      q: "hello",
      tags: ["testing", "nextjs"],
      namespace: "acme",
      source: "github" as const,
      license: "MIT",
    };
    const href = buildExploreHref(state);
    expect(href).toBe(
      "/explore?q=hello&tag=testing&tag=nextjs&namespace=acme&source=github&license=MIT",
    );

    const url = new URL(href, "https://tsumu.invalid");
    const parsed = parseExploreState({
      q: url.searchParams.get("q") ?? undefined,
      tag: url.searchParams.getAll("tag"),
      namespace: url.searchParams.get("namespace") ?? undefined,
      source: url.searchParams.get("source") ?? undefined,
      license: url.searchParams.get("license") ?? undefined,
    });
    expect(parsed).toEqual(state);
  });

  it("removes one active filter without disturbing the rest", () => {
    const state = {
      q: "hello",
      tags: ["testing", "nextjs"],
      namespace: "acme",
      source: "github" as const,
      license: "MIT",
    };

    expect(removeExploreFilter(state, { type: "q" })).toEqual({
      tags: ["testing", "nextjs"],
      namespace: "acme",
      source: "github",
      license: "MIT",
    });
    expect(removeExploreFilter(state, { type: "tag", value: "testing" })).toEqual({
      q: "hello",
      tags: ["nextjs"],
      namespace: "acme",
      source: "github",
      license: "MIT",
    });
    expect(removeExploreFilter(state, { type: "source" })).not.toHaveProperty("source");
    expect(removeExploreFilter(state, { type: "namespace" })).not.toHaveProperty("namespace");
    expect(removeExploreFilter(state, { type: "license" })).not.toHaveProperty("license");
  });

  it("updates only the query field for search submissions", () => {
    expect(buildExploreHrefWithQuery({ tags: ["testing"] }, "  cursor ")).toBe(
      "/explore?q=cursor&tag=testing",
    );
    expect(buildExploreHrefWithQuery({ q: "old", tags: ["testing"] }, "   ")).toBe(
      "/explore?tag=testing",
    );
  });

  it("accepts only same-origin /explore return links", () => {
    expect(parseExploreFromParam("/explore?tag=testing&q=hello")).toEqual({
      q: "hello",
      tags: ["testing"],
    });
    expect(parseExploreFromParam("https://evil.example/explore?tag=testing")).toEqual({ tags: [] });
    expect(parseExploreFromParam("//evil.example/explore?tag=testing")).toEqual({ tags: [] });
    expect(parseExploreFromParam("/skills/acme/hello")).toEqual({ tags: [] });
  });

  it("builds the skill-list API query with repeatable tags and cursor", () => {
    const params = buildSkillListSearchParams({
      q: "hello",
      tags: ["testing", "nextjs"],
      namespace: "acme",
      source: "github",
      license: "MIT",
      limit: 20,
      cursor: "abc",
    });

    expect(params.getAll("tag")).toEqual(["testing", "nextjs"]);
    expect(params.get("q")).toBe("hello");
    expect(params.get("namespace")).toBe("acme");
    expect(params.get("source")).toBe("github");
    expect(params.get("license")).toBe("MIT");
    expect(params.get("limit")).toBe("20");
    expect(params.get("cursor")).toBe("abc");
  });

  it("builds canonical skill links and preserves return state", () => {
    expect(canonicalSkillHref("acme/hello skill")).toBe("/skills/acme/hello%20skill");
    expect(buildSkillDetailHref("acme/hello-skill", "/explore?q=hello&tag=testing")).toBe(
      "/skills/acme/hello-skill?from=%2Fexplore%3Fq%3Dhello%26tag%3Dtesting",
    );
    expect(buildSkillDetailHref("acme/hello-skill")).toBe("/skills/acme/hello-skill");
  });
});
