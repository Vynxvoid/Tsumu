import { sql } from "drizzle-orm";
import { getDb } from "@/lib/service";
import { jsonError, jsonOk } from "@/lib/http";

export async function GET(req: Request) {
  try {
    const db = getDb();
    await db.execute(sql`select 1 as ok`);
    return jsonOk(req, { status: "ready" });
  } catch {
    return jsonError(req, 503, "NOT_READY", "Database is not available.");
  }
}
