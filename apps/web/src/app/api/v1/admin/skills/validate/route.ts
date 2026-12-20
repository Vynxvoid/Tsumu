import { parseSkillMarkdown } from "@tsumu/skill-format";
import { validateSkillInputSchema } from "@tsumu/contracts";
import { handleBodyError, handleRouteError, jsonError, jsonOk, readJsonBody } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getEnv } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const limited = rateLimit(req, { windowMs: 60_000, max: 60, keyPrefix: "admin-validate" });
  if (limited) return limited;
  const authErr = requireAdmin(req);
  if (authErr) return authErr;
  try {
    const body = await readJsonBody(req, getEnv().REQUEST_BODY_LIMIT_BYTES);
    const parsed = validateSkillInputSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        req,
        400,
        "VALIDATION_ERROR",
        "Invalid validation request",
        parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          code: "INVALID_FIELD",
          message: i.message,
        })),
      );
    }
    const result = parseSkillMarkdown({
      content: parsed.data.content,
      ...(parsed.data.directoryName ? { directoryName: parsed.data.directoryName } : {}),
      ...(parsed.data.sourcePath ? { sourcePath: parsed.data.sourcePath } : {}),
      maxBytes: getEnv().REQUEST_BODY_LIMIT_BYTES,
    });
    return jsonOk(req, result);
  } catch (err) {
    const bodyErr = handleBodyError(req, err);
    if (bodyErr) return bodyErr;
    return handleRouteError(req, err);
  }
}
