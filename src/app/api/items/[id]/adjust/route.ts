import { getDb } from "@/lib/db";
import { getSession, jsonError, logActivity, serializeItem, toObjectId } from "@/lib/server";

// Stock in (+) or stock out (-) with a reason. Never lets quantity go below zero.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return jsonError("Not signed in.", 401);
  const _id = toObjectId((await ctx.params).id);
  if (!_id) return jsonError("Item not found.", 404);

  const body = (await request.json().catch(() => null)) as { delta?: unknown; reason?: unknown } | null;
  const delta = Number(body?.delta);
  if (!Number.isFinite(delta) || delta === 0) return jsonError("Enter a quantity to add or remove.");
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 200) : "";

  const db = await getDb();
  const filter = delta < 0 ? { _id, quantity: { $gte: -delta } } : { _id };
  const after = await db
    .collection("items")
    .findOneAndUpdate(
      filter,
      { $inc: { quantity: delta }, $set: { updatedBy: session.name, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
  if (!after) {
    const exists = await db.collection("items").findOne({ _id }, { projection: { quantity: 1 } });
    if (!exists) return jsonError("Item not found.", 404);
    return jsonError(`Only ${exists.quantity} in stock — can't remove ${-delta}.`, 409);
  }
  await logActivity(db, {
    itemId: String(_id),
    itemName: after.name,
    itemCode: after.code,
    action: delta > 0 ? "stock_in" : "stock_out",
    by: session.name,
    delta,
    quantityAfter: after.quantity,
    reason,
  });
  return Response.json({ item: serializeItem(after) });
}
