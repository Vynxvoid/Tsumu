import { NextResponse } from "next/server";
import { DomainError } from "@tsumu/domain";
import { ZodError } from "zod";
import { getCorsOrigins } from "./env";

export function requestId(req: Request): string {
  return req.headers.get("x-request-id")?.trim() || crypto.randomUUID();
}

export function jsonError(
  req: Request,
  status: number,
  code: string,
  message: string,
  details?: Array<{ field?: string; code: string; message: string }>,
) {
  const rid = requestId(req);
  const body = {
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
      request_id: rid,
    },
  };
  const res = NextResponse.json(body, { status });
  res.headers.set("x-request-id", rid);
  return applyCors(req, res);
}

export function jsonOk<T>(req: Request, data: T, status = 200) {
  const rid = requestId(req);
  const res = NextResponse.json(data, { status });
  res.headers.set("x-request-id", rid);
  return applyCors(req, res);
}

export function applyCors(req: Request, res: NextResponse): NextResponse {
  const origin = req.headers.get("origin");
  const allowed = getCorsOrigins();
  if (origin && allowed.includes(origin)) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Vary", "Origin");
    res.headers.set("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS");
    res.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Request-Id");
    res.headers.set("Access-Control-Max-Age", "600");
  }
  return res;
}

export function handleRouteError(req: Request, err: unknown): NextResponse {
  if (err instanceof DomainError) {
    return jsonError(req, err.status, err.code, err.message, err.details);
  }
  if (err instanceof ZodError) {
    return jsonError(
      req,
      400,
      "VALIDATION_ERROR",
      "The request contains invalid fields.",
      err.issues.map((i) => {
        const field = i.path.join(".");
        return {
          ...(field ? { field } : {}),
          code: "INVALID_FIELD",
          message: i.message,
        };
      }),
    );
  }
  // Do not leak internals
  console.error(
    JSON.stringify({
      level: "error",
      msg: "unhandled_error",
      request_id: requestId(req),
      error: err instanceof Error ? err.message : String(err),
    }),
  );
  return jsonError(req, 500, "INTERNAL_ERROR", "An unexpected error occurred.");
}

export async function readJsonBody(req: Request, maxBytes: number): Promise<unknown> {
  const contentLength = req.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new BodyTooLargeError(maxBytes);
  }
  const text = await req.text();
  const size = Buffer.byteLength(text, "utf8");
  if (size > maxBytes) {
    throw new BodyTooLargeError(maxBytes);
  }
  if (!text.trim()) {
    throw new DomainError(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new DomainError(400, "INVALID_JSON", "Request body must be valid JSON");
  }
}

export class BodyTooLargeError extends Error {
  constructor(public maxBytes: number) {
    super(`Request body exceeds ${maxBytes} bytes`);
    this.name = "BodyTooLargeError";
  }
}

export function handleBodyError(req: Request, err: unknown): NextResponse | null {
  if (err instanceof BodyTooLargeError) {
    return jsonError(req, 413, "PAYLOAD_TOO_LARGE", err.message, [
      { code: "PAYLOAD_TOO_LARGE", message: `Maximum request body size is ${err.maxBytes} bytes` },
    ]);
  }
  return null;
}
