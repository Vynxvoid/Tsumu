import { getRegistryService } from "@/lib/service";
import { handleBodyError, handleRouteError, jsonOk, readJsonBody } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getEnv } from "@/lib/env";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ skillId: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const limited = rateLimit(req, { windowMs: 60_000, max: 60, keyPrefix: "admin" });
  if (limited) return limited;
  const authErr = requireAdmin(req);
  if (authErr) return authErr;
  try {
    const { skillId } = await ctx.params;
    const body = await readJsonBody(req, getEnv().REQUEST_BODY_LIMIT_BYTES);
    const source = await getRegistryService().addSource(skillId, body);
    return jsonOk(req, { source }, 201);
  } catch (err) {
    const bodyErr = handleBodyError(req, err);
    if (bodyErr) return bodyErr;
    return handleRouteError(req, err);
  }
}
