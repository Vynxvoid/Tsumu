import {
  publicSkillListResponseSchema,
  type ApiErrorBody,
  type PublicSkillListResponse,
} from "@tsumu/contracts";
import { buildSkillListSearchParams, type SkillListRequest } from "./explore-state";

export type RegistryClientErrorKind =
  | "bad_request"
  | "not_found"
  | "unavailable"
  | "malformed"
  | "network";

export class RegistryClientError extends Error {
  constructor(
    public kind: RegistryClientErrorKind,
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "RegistryClientError";
  }
}

function isErrorEnvelope(value: unknown): value is ApiErrorBody {
  if (!value || typeof value !== "object") return false;
  const error = (value as { error?: unknown }).error;
  return Boolean(
    error && typeof error === "object" && typeof (error as { code?: unknown }).code === "string",
  );
}

export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

export async function fetchPublicSkills(
  request: SkillListRequest,
  options: { signal?: AbortSignal } = {},
): Promise<PublicSkillListResponse> {
  const query = buildSkillListSearchParams(request).toString();
  let response: Response;
  try {
    response = await fetch(`/api/v1/skills${query ? `?${query}` : ""}`, {
      method: "GET",
      headers: { accept: "application/json" },
      cache: "no-store",
      ...(options.signal ? { signal: options.signal } : {}),
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new RegistryClientError("network", "The registry could not be reached.");
  }

  let payload: unknown = undefined;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const code = isErrorEnvelope(payload) ? payload.error.code : undefined;
    if (response.status === 404) {
      throw new RegistryClientError("not_found", "The requested registry item was not found.", 404);
    }
    if (response.status === 400 || response.status === 422) {
      throw new RegistryClientError(
        "bad_request",
        code === "INVALID_CURSOR"
          ? "The pagination cursor is no longer valid."
          : "The registry rejected this query.",
        response.status,
      );
    }
    throw new RegistryClientError(
      "unavailable",
      "The registry is unavailable right now.",
      response.status,
    );
  }

  const parsed = publicSkillListResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new RegistryClientError("malformed", "The registry returned an unexpected response.");
  }
  return parsed.data;
}
