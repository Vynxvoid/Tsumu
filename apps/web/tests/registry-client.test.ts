import { afterEach, describe, expect, it, vi } from "vitest";
import { RegistryClientError, fetchPublicSkills, isAbortError } from "@/lib/registry-client";

const listPayload = {
  items: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      canonical_id: "acme/hello-skill",
      name: "hello-skill",
      description: "A hello world skill for testing search and registry.",
      status: "published",
      license_declared: "MIT",
      compatibility: "Node 24+",
      tags: ["testing"],
      latest_version: null,
      primary_source: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    },
  ],
  page: { limit: 20, has_more: false, next_cursor: null },
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("registry client", () => {
  it("requests the public skills API with filters and cursor", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(listPayload));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchPublicSkills({
      q: "hello",
      tags: ["testing", "nextjs"],
      namespace: "acme",
      source: "github",
      license: "MIT",
      limit: 20,
      cursor: "next",
    });

    expect(result).toEqual(listPayload);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "/api/v1/skills?q=hello&tag=testing&tag=nextjs&namespace=acme&source=github&license=MIT&limit=20&cursor=next",
    );
    expect(init.cache).toBe("no-store");
  });

  it("maps invalid cursor responses to a bad-request error", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ error: { code: "INVALID_CURSOR", message: "Cursor is malformed" } }, 400),
        ),
    );

    await expect(fetchPublicSkills({ limit: 20, cursor: "bad" })).rejects.toMatchObject({
      kind: "bad_request",
      message: "The pagination cursor is no longer valid.",
      status: 400,
    });
  });

  it("maps server failures to unavailable rather than an empty list", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ error: { code: "INTERNAL_ERROR", message: "boom" } }, 500),
        ),
    );

    await expect(fetchPublicSkills({ limit: 20 })).rejects.toMatchObject({
      kind: "unavailable",
      status: 500,
    });
  });

  it("rejects malformed payloads", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ items: "wrong" })));

    await expect(fetchPublicSkills({ limit: 20 })).rejects.toMatchObject({
      kind: "malformed",
    });
  });

  it("maps network failures and preserves abort errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(fetchPublicSkills({ limit: 20 })).rejects.toMatchObject({
      kind: "network",
    });

    const abortError = new DOMException("Aborted", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortError));
    await expect(fetchPublicSkills({ limit: 20 })).rejects.toBe(abortError);
    expect(isAbortError(abortError)).toBe(true);
    expect(new RegistryClientError("network", "x").kind).toBe("network");
  });
});
