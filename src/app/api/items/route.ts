import { getDb } from "@/lib/db";
import { getSession, jsonError, logActivity, nextItemCode, serializeItem, validateItem } from "@/lib/server";

export async function GET() {
  if (!(await getSession())) return jsonError("Not signed in.", 401);
  const db = await getDb();
  const docs = await db.collection("items").find({}).sort({ updatedAt: -1 }).toArray();
  return Response.json({ items: docs.map(serializeItem) });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return jsonError("Not signed in.", 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const v = validateItem(body, false);
  if (!v.ok) return jsonError(v.error);

  const db = await getDb();
  const items = db.collection("items");

  // clientId makes retries from the offline queue safe: the same record is never saved twice.
  const clientId = typeof body?.clientId === "string" ? body.clientId.slice(0, 64) : undefined;
  if (clientId) {
    const existing = await items.findOne({ clientId });
    if (existing) return Response.json({ item: serializeItem(existing), duplicate: true });
  }

  const now = new Date();
  const doc = {
    ...v.value,
    code: await nextItemCode(db),
    ...(clientId ? { clientId } : {}),
    createdBy: session.name,
    updatedBy: session.name,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await items.insertOne(doc);
  await logActivity(db, {
    itemId: String(insertedId),
    itemName: doc.name!,
    itemCode: doc.code,
    action: "created",
    by: session.name,
    quantityAfter: doc.quantity,
  });
  return Response.json({ item: serializeItem({ _id: insertedId, ...doc }) }, { status: 201 });
}
