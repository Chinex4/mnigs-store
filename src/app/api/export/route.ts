import { getDb } from "@/lib/db";
import { getSession, jsonError, serializeItem } from "@/lib/server";

const COLUMNS = [
  ["code", "Code"],
  ["name", "Name"],
  ["category", "Category"],
  ["brand", "Brand"],
  ["spec", "Size / Rating / Model"],
  ["quantity", "Quantity"],
  ["unit", "Unit"],
  ["minQuantity", "Reorder level"],
  ["location", "Location"],
  ["condition", "Condition"],
  ["unitCost", "Unit cost (NGN)"],
  ["notes", "Notes"],
  ["createdBy", "Recorded by"],
  ["createdAt", "Recorded at"],
  ["updatedBy", "Last updated by"],
  ["updatedAt", "Last updated at"],
] as const;

function cell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  if (!(await getSession())) return jsonError("Not signed in.", 401);
  const db = await getDb();
  const items = (await db.collection("items").find({}).sort({ category: 1, name: 1 }).toArray()).map(serializeItem);
  const lines = [
    COLUMNS.map(([, h]) => h).join(","),
    ...items.map((i) => COLUMNS.map(([k]) => cell(i[k])).join(",")),
  ];
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mnigs-inventory-${date}.csv"`,
    },
  });
}
