import { describe, expect, it } from "vitest";
import { DomainError } from "../src/index.js";

describe("DomainError", () => {
  it("carries status/code/details", () => {
    const err = new DomainError(409, "CONFLICT", "conflict", [{ code: "X", message: "x" }]);
    expect(err.status).toBe(409);
    expect(err.code).toBe("CONFLICT");
    expect(err.details?.[0]?.code).toBe("X");
    expect(err.name).toBe("DomainError");
  });
});
