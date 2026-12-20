import { getRegistryService } from "@/lib/service";
import { handleBodyError, handleRouteError, jsonOk, readJsonBody } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getEnv } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const limited = rateLimit(req, { windowMs: 60_000, max: 30, keyPrefix: "admin" });
  if (limited) return limited;
  const authErr = requireAdmin(req);
  if (authErr) return authErr;
  try {
    const body = await readJsonBody(req, getEnv().REQUEST_BODY_LIMIT_BYTES);
    const result = await getRegistryService().registerSkill(body);
    if (!result.created) {
      // Idempotent: same canonical + same source identity
      return jsonOk(req, { skill: result.skill, created: false }, 200);
    }
    return jsonOk(req, { skill: result.skill, sources: result.sources, created: true }, 201);
  } catch (err) {
    const bodyErr = handleBodyError(req, err);
    if (bodyErr) return bodyErr;
    return handleRouteError(req, err);
  }
}
