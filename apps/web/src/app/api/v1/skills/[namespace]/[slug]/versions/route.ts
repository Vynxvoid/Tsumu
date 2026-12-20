import { getRegistryService } from "@/lib/service";
import { handleRouteError, jsonOk } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ namespace: string; slug: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const limited = rateLimit(req, { windowMs: 60_000, max: 120, keyPrefix: "public" });
  if (limited) return limited;
  try {
    const { namespace, slug } = await ctx.params;
    const items = await getRegistryService().getPublicSkillVersions(namespace, slug);
    return jsonOk(req, { items });
  } catch (err) {
    return handleRouteError(req, err);
  }
}
