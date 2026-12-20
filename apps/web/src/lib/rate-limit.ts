import { jsonError } from "./http";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
}

export function rateLimit(req: Request, opts: RateLimitOptions): Response | null {
  const ip = clientIp(req);
  const key = `${opts.keyPrefix}:${ip}`;
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + opts.windowMs });
    cleanup(now);
    return null;
  }
  existing.count += 1;
  if (existing.count > opts.max) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    const res = jsonError(req, 429, "RATE_LIMITED", "Too many requests. Please try again later.");
    res.headers.set("Retry-After", String(retryAfter));
    return res;
  }
  return null;
}

function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim() || "unknown";
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "local";
}

function cleanup(now: number) {
  if (buckets.size < 5000) return;
  for (const [k, v] of buckets) {
    if (v.resetAt <= now) buckets.delete(k);
  }
}

// For tests
export function _resetRateLimits() {
  buckets.clear();
}
