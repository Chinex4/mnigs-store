"use client";

import Link from "next/link";
import type { Activity } from "@/lib/types";
import { fmtNum, fmtWhen } from "./ui";

const FIELD_LABELS: Record<string, string> = {
  name: "name",
  category: "category",
  brand: "brand",
  spec: "size/rating",
  quantity: "quantity",
  unit: "unit",
  minQuantity: "reorder level",
  location: "location",
  condition: "condition",
  unitCost: "unit cost",
  notes: "notes",
};

const fmtVal = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));

function describe(a: Activity) {
  switch (a.action) {
    case "created":
      return <>recorded with {fmtNum(a.quantityAfter ?? 0)} in stock</>;
    case "deleted":
      return <>deleted</>;
    case "stock_in":
      return (
        <>
          <span className="font-semibold text-emerald-700">+{fmtNum(a.delta ?? 0)}</span> added → {fmtNum(a.quantityAfter ?? 0)}
          {a.reason && <span className="text-slate-500"> · {a.reason}</span>}
        </>
      );
    case "stock_out":
      return (
        <>
          <span className="font-semibold text-red-600">{fmtNum(a.delta ?? 0)}</span> taken out → {fmtNum(a.quantityAfter ?? 0)}
          {a.reason && <span className="text-slate-500"> · {a.reason}</span>}
        </>
      );
    case "updated":
      return (
        <>
          changed{" "}
          {(a.changes ?? []).map((c, i) => (
            <span key={c.field}>
              {i > 0 && ", "}
              {FIELD_LABELS[c.field] ?? c.field}
              {c.field !== "notes" && (
                <span className="text-slate-500">
                  {" "}
                  ({fmtVal(c.from)} → {fmtVal(c.to)})
                </span>
              )}
            </span>
          ))}
        </>
      );
  }
}

const DOT: Record<string, string> = {
  created: "bg-brand-500",
  updated: "bg-slate-400",
  deleted: "bg-red-500",
  stock_in: "bg-emerald-500",
  stock_out: "bg-amber-500",
};

export function ActivityList({ activity, showItem = true }: { activity: Activity[]; showItem?: boolean }) {
  return (
    <ul className="divide-y divide-slate-100">
      {activity.map((a) => (
        <li key={a._id} className="flex gap-3 px-4 py-3 text-sm">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[a.action]}`} />
          <div className="min-w-0 flex-1">
            <p className="text-slate-800">
              {showItem && (
                <>
                  {a.action === "deleted" ? (
                    <span className="font-semibold line-through decoration-slate-400">{a.itemName}</span>
                  ) : (
                    <Link href={`/items/${a.itemId}`} className="font-semibold hover:text-brand-600">
                      {a.itemName}
                    </Link>
                  )}{" "}
                </>
              )}
              {describe(a)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {a.by} · {fmtWhen(a.at)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
