import "server-only";
import { timingSafeEqual } from "node:crypto";
import { getEnv, isAdminConfigured } from "./env";
import { jsonError } from "./http";

export function requireAdmin(req: Request): Response | null {
  if (!isAdminConfigured()) {
    return jsonError(
      req,
      503,
      "ADMIN_DISABLED",
      "Admin API is disabled because TSUMU_ADMIN_API_KEY is not configured.",
    );
  }
  const configured = getEnv().TSUMU_ADMIN_API_KEY!;

  const auth = req.headers.get("authorization") ?? "";
  const [scheme, ...rest] = auth.split(" ");
  const token = rest.join(" ").trim();
  if (scheme !== "Bearer" || !token) {
    return jsonError(req, 401, "UNAUTHORIZED", "Missing or invalid admin credentials.");
  }
  if (!safeEqual(token, configured)) {
    return jsonError(req, 401, "UNAUTHORIZED", "Missing or invalid admin credentials.");
  }
  return null;
}

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) {
    const dummy = Buffer.alloc(aBuf.length);
    try {
      timingSafeEqual(aBuf, aBuf);
      timingSafeEqual(dummy, dummy);
    } catch {
      // ignore
    }
    return false;
  }
  return timingSafeEqual(aBuf, bBuf);
}
