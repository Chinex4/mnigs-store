import { getDb } from "@/lib/db";
import { getSession, jsonError, serializeActivity } from "@/lib/server";

export async function GET(request: Request) {
  if (!(await getSession())) return jsonError("Not signed in.", 401);
  const limit = Math.min(Math.max(Number(new URL(request.url).searchParams.get("limit")) || 50, 1), 500);
  const db = await getDb();
  const docs = await db.collection("activity").find({}).sort({ at: -1 }).limit(limit).toArray();
  return Response.json({ activity: docs.map(serializeActivity) });
}
