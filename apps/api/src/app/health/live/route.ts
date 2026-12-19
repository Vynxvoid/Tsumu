import { jsonOk } from "@/lib/http";

export async function GET(req: Request) {
  return jsonOk(req, { status: "ok" });
}
