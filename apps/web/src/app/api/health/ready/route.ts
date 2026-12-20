import { sql } from "drizzle-orm";
import { getDb } from "@/lib/service";
import { jsonError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const db = getDb();
    await db.execute(sql`select 1 as ok`);
    const res = jsonOk(req, { status: "ready" });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    const res = jsonError(req, 503, "NOT_READY", "Database is not available.");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
}
