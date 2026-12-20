import { getRegistryService } from "@/lib/service";
import { handleRouteError, jsonOk } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const limited = rateLimit(req, { windowMs: 60_000, max: 120, keyPrefix: "public" });
  if (limited) return limited;
  try {
    const items = await getRegistryService().listTags();
    return jsonOk(req, { items });
  } catch (err) {
    return handleRouteError(req, err);
  }
}
