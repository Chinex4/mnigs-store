import "server-only";
import { cookies } from "next/headers";
import { ObjectId, type Db, type WithId, type Document } from "mongodb";
import { SESSION_COOKIE, verifySessionToken, type Session } from "./auth";
import { CONDITIONS, type Activity, type Item, type ItemInput } from "./types";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}

export function toObjectId(id: string): ObjectId | null {
  return ObjectId.isValid(id) && String(new ObjectId(id)) === id ? new ObjectId(id) : null;
}

export function serializeItem(d: WithId<Document>): Item {
  return {
    _id: String(d._id),
    code: d.code,
    name: d.name,
    category: d.category,
    brand: d.brand ?? "",
    spec: d.spec ?? "",
    quantity: d.quantity ?? 0,
    unit: d.unit ?? "pcs",
    minQuantity: d.minQuantity ?? 0,
    location: d.location ?? "",
    condition: d.condition ?? "Good",
    unitCost: d.unitCost ?? null,
    notes: d.notes ?? "",
    createdBy: d.createdBy ?? "",
    updatedBy: d.updatedBy ?? "",
    createdAt: new Date(d.createdAt).toISOString(),
    updatedAt: new Date(d.updatedAt).toISOString(),
  };
}

export function serializeActivity(d: WithId<Document>): Activity {
  return { ...(d as unknown as Activity), _id: String(d._id), at: new Date(d.at).toISOString() };
}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => {
  if (v === "" || v === null || v === undefined) return NaN;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : NaN;
};

/** Validates a full (create) or partial (update) item payload. */
export function validateItem(
  body: unknown,
  partial: boolean,
): { ok: true; value: Partial<ItemInput> } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid request body." };
  const b = body as Record<string, unknown>;
  const out: Partial<ItemInput> = {};
  const has = (k: string) => k in b;

  if (!partial || has("name")) {
    out.name = str(b.name, 120);
    if (!out.name) return { ok: false, error: "Item name is required." };
  }
  if (!partial || has("category")) {
    out.category = str(b.category, 60) || "Other";
  }
  if (!partial || has("quantity")) {
    const q = num(b.quantity);
    if (Number.isNaN(q) || q < 0) return { ok: false, error: "Quantity must be 0 or more." };
    out.quantity = q;
  }
  if (!partial || has("minQuantity")) {
    const q = num(b.minQuantity ?? 0);
    out.minQuantity = Number.isNaN(q) || q < 0 ? 0 : q;
  }
  if (!partial || has("unitCost")) {
    const c = num(b.unitCost);
    out.unitCost = Number.isNaN(c) || c < 0 ? null : c;
  }
  if (!partial || has("condition")) {
    const c = str(b.condition, 20);
    out.condition = (CONDITIONS as readonly string[]).includes(c) ? (c as ItemInput["condition"]) : "Good";
  }
  for (const k of ["brand", "spec", "unit", "location"] as const) {
    if (!partial || has(k)) out[k] = str(b[k], 120);
  }
  if (!partial || has("notes")) out.notes = str(b.notes, 2000);
  if (out.unit === "") out.unit = "pcs";
  return { ok: true, value: out };
}

export async function nextItemCode(db: Db): Promise<string> {
  const r = await db
    .collection<{ _id: string; seq: number }>("counters")
    .findOneAndUpdate({ _id: "item" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  return `MNG-${String(r?.seq ?? 1).padStart(4, "0")}`;
}

export async function logActivity(db: Db, entry: Omit<Activity, "_id" | "at">) {
  await db.collection("activity").insertOne({ ...entry, at: new Date() });
}
