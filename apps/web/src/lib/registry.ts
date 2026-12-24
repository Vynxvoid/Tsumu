import "server-only";
import { cache } from "react";
import { ZodError } from "zod";
import { DomainError } from "@tsumu/domain";
import {
  publicSkillDetailResponseSchema,
  publicSkillListResponseSchema,
  publicSkillVersionsResponseSchema,
  tagListResponseSchema,
  type PublicSkillDetail,
  type PublicSkillListResponse,
  type PublicSkillVersion,
  type TagSummary,
} from "@tsumu/contracts";
import type { SkillListQuery } from "./explore-state";
import { logger } from "./logger";
import { getRegistryService } from "./service";

export class RegistryNotFoundError extends Error {
  constructor() {
    super("The requested skill is not publicly available.");
    this.name = "RegistryNotFoundError";
  }
}

export class RegistryUnavailableError extends Error {
  constructor() {
    super("The registry is unavailable.");
    this.name = "RegistryUnavailableError";
  }
}

function rethrowRegistryError(error: unknown): never {
  if (error instanceof RegistryNotFoundError || error instanceof RegistryUnavailableError) {
    throw error;
  }
  if (error instanceof DomainError && error.status === 404) {
    throw new RegistryNotFoundError();
  }
  const code =
    error instanceof DomainError
      ? error.code
      : error instanceof ZodError
        ? "INVALID_RESPONSE"
        : "REGISTRY_READ_FAILED";
  logger.error({ code }, "marketplace_registry_read_failed");
  throw new RegistryUnavailableError();
}

export const searchPublicSkills = cache(
  async (query: SkillListQuery): Promise<PublicSkillListResponse> => {
    try {
      const result = await getRegistryService().searchSkills({
        ...(query.q ? { q: query.q } : {}),
        ...(query.tags && query.tags.length > 0 ? { tags: query.tags } : {}),
        ...(query.namespace ? { namespace: query.namespace } : {}),
        ...(query.source ? { source: query.source } : {}),
        ...(query.license ? { license: query.license } : {}),
        limit: query.limit,
        ...(query.cursor ? { cursor: query.cursor } : {}),
      });
      return publicSkillListResponseSchema.parse(result);
    } catch (error) {
      rethrowRegistryError(error);
    }
  },
);

export const getPublicSkillDetail = cache(
  async (namespace: string, slug: string): Promise<PublicSkillDetail> => {
    try {
      const result = await getRegistryService().getPublicSkill(namespace, slug);
      return publicSkillDetailResponseSchema.parse({ skill: result }).skill;
    } catch (error) {
      rethrowRegistryError(error);
    }
  },
);

export const getPublicSkillVersions = cache(
  async (namespace: string, slug: string): Promise<PublicSkillVersion[]> => {
    try {
      const result = await getRegistryService().getPublicSkillVersions(namespace, slug);
      return publicSkillVersionsResponseSchema.parse({ items: result }).items;
    } catch (error) {
      rethrowRegistryError(error);
    }
  },
);

export const getSkillPageData = cache(
  async (
    namespace: string,
    slug: string,
  ): Promise<{ skill: PublicSkillDetail; versions: PublicSkillVersion[] }> => {
    const [skill, versions] = await Promise.all([
      getPublicSkillDetail(namespace, slug),
      getPublicSkillVersions(namespace, slug),
    ]);
    return { skill, versions };
  },
);

export const listPublicTags = cache(async (): Promise<TagSummary[]> => {
  try {
    const result = await getRegistryService().listTags();
    return tagListResponseSchema.parse({ items: result }).items;
  } catch (error) {
    rethrowRegistryError(error);
  }
});
