import { getDb } from "@/lib/db";
import {
  getSession,
  jsonError,
  logActivity,
  serializeActivity,
  serializeItem,
  toObjectId,
  validateItem,
} from "@/lib/server";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  if (!(await getSession())) return jsonError("Not signed in.", 401);
  const _id = toObjectId((await ctx.params).id);
  if (!_id) return jsonError("Item not found.", 404);
  const db = await getDb();
  const doc = await db.collection("items").findOne({ _id });
  if (!doc) return jsonError("Item not found.", 404);
  const history = await db.collection("activity").find({ itemId: String(_id) }).sort({ at: -1 }).limit(100).toArray();
  return Response.json({ item: serializeItem(doc), history: history.map(serializeActivity) });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session) return jsonError("Not signed in.", 401);
  const _id = toObjectId((await ctx.params).id);
  if (!_id) return jsonError("Item not found.", 404);

  const v = validateItem(await request.json().catch(() => null), true);
  if (!v.ok) return jsonError(v.error);

  const db = await getDb();
  const before = await db.collection("items").findOne({ _id });
  if (!before) return jsonError("Item not found.", 404);

  const changes = Object.entries(v.value)
    .filter(([k, val]) => (before[k] ?? null) !== (val ?? null))
    .map(([field, to]) => ({ field, from: before[field] ?? null, to }));
  if (changes.length === 0) return Response.json({ item: serializeItem(before) });

  const after = await db
    .collection("items")
    .findOneAndUpdate(
      { _id },
      { $set: { ...v.value, updatedBy: session.name, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
  await logActivity(db, {
    itemId: String(_id),
    itemName: after!.name,
    itemCode: after!.code,
    action: "updated",
    by: session.name,
    changes,
    quantityAfter: after!.quantity,
  });
  return Response.json({ item: serializeItem(after!) });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session) return jsonError("Not signed in.", 401);
  const _id = toObjectId((await ctx.params).id);
  if (!_id) return jsonError("Item not found.", 404);
  const db = await getDb();
  const doc = await db.collection("items").findOneAndDelete({ _id });
  if (!doc) return jsonError("Item not found.", 404);
  await logActivity(db, {
    itemId: String(_id),
    itemName: doc.name,
    itemCode: doc.code,
    action: "deleted",
    by: session.name,
    quantityAfter: doc.quantity,
  });
  return Response.json({ ok: true });
}
