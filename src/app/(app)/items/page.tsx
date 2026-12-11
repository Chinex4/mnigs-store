"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { useInventory } from "@/components/inventory-provider";
import { ConditionBadge, Empty, PageHeader, StockBadge, fmtNum, fmtWhen } from "@/components/ui";
import { CONDITIONS, isLowStock, type Item } from "@/lib/types";

const SORTS: Record<string, { label: string; fn: (a: Item, b: Item) => number }> = {
  recent: { label: "Recently updated", fn: (a, b) => b.updatedAt.localeCompare(a.updatedAt) },
  name: { label: "Name A–Z", fn: (a, b) => a.name.localeCompare(b.name) },
  qty_asc: { label: "Quantity (low → high)", fn: (a, b) => a.quantity - b.quantity },
  qty_desc: { label: "Quantity (high → low)", fn: (a, b) => b.quantity - a.quantity },
  category: { label: "Category", fn: (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name) },
  location: { label: "Location", fn: (a, b) => a.location.localeCompare(b.location) || a.name.localeCompare(b.name) },
};

function ItemsView() {
  const { items, loading, refresh } = useInventory();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const location = params.get("location") ?? "";
  const condition = params.get("condition") ?? "";
  const stock = params.get("stock") ?? "";
  const sort = params.get("sort") ?? "recent";

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  const categories = useMemo(() => [...new Set(items.map((i) => i.category))].sort(), [items]);
  const locations = useMemo(() => [...new Set(items.map((i) => i.location).filter(Boolean))].sort(), [items]);

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return items
      .filter((i) => {
        if (category && i.category !== category) return false;
        if (location && i.location !== location) return false;
        if (condition && i.condition !== condition) return false;
        if (stock === "low" && !(isLowStock(i) || i.quantity === 0)) return false;
        if (stock === "out" && i.quantity !== 0) return false;
        if (words.length) {
          const hay = [i.name, i.code, i.brand, i.spec, i.location, i.category, i.notes].join(" ").toLowerCase();
          if (!words.every((w) => hay.includes(w))) return false;
        }
        return true;
      })
      .sort((SORTS[sort] ?? SORTS.recent).fn);
  }, [items, q, category, location, condition, stock, sort]);

  const anyFilter = q || category || location || condition || stock;

  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle={loading ? "Loading…" : `${filtered.length} of ${items.length} items`}
        actions={
          <>
            <button onClick={() => refresh()} className="btn-secondary" title="Reload from the server">
              Refresh
            </button>
            <a href="/api/export" className="btn-secondary">
              Export CSV
            </a>
            <Link href="/items/new" className="btn-primary">
              + Record item
            </Link>
          </>
        }
      />

      <div className="card mb-4 space-y-3 p-3">
        <input
          type="search"
          className="input"
          placeholder="Search name, code, brand, size, location…"
          value={q}
          onChange={(e) => setParam("q", e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <select className="input" value={category} onChange={(e) => setParam("category", e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input" value={location} onChange={(e) => setParam("location", e.target.value)} aria-label="Location">
            <option value="">All locations</option>
            {locations.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input" value={condition} onChange={(e) => setParam("condition", e.target.value)} aria-label="Condition">
            <option value="">Any condition</option>
            {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input" value={stock} onChange={(e) => setParam("stock", e.target.value)} aria-label="Stock level">
            <option value="">Any stock level</option>
            <option value="low">Low or out of stock</option>
            <option value="out">Out of stock</option>
          </select>
          <select className="input col-span-2 md:col-span-1" value={sort} onChange={(e) => setParam("sort", e.target.value)} aria-label="Sort">
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </div>
        {anyFilter && (
          <button onClick={() => router.replace(pathname)} className="text-sm font-medium text-brand-600 hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {!loading && filtered.length === 0 ? (
        <Empty title={items.length ? "No items match" : "No items recorded yet"}>
          {items.length ? "Try a different search or clear the filters." : <Link href="/items/new" className="font-semibold text-brand-600">Record the first item →</Link>}
        </Empty>
      ) : (
        <>
          {/* Mobile cards */}
          <ul className="space-y-2 md:hidden">
            {filtered.map((i) => (
              <li key={i._id}>
                <Link href={`/items/${i._id}`} className="card flex items-start justify-between gap-3 p-3 active:bg-slate-50">
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug">{i.name}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {[i.spec, i.brand, i.location].filter(Boolean).join(" · ") || i.category}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      <ConditionBadge condition={i.condition} />
                      <StockBadge item={i} />
                    </div>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="block text-lg font-bold tabular-nums">{fmtNum(i.quantity)}</span>
                    <span className="text-xs text-slate-500">{i.unit}</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Item</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 text-right font-medium">Qty</th>
                  <th className="px-4 py-3 font-medium">Condition</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((i) => (
                  <tr key={i._id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/items/${i._id}`)}>
                    <td className="px-4 py-3">
                      <Link href={`/items/${i._id}`} className="font-semibold text-slate-900 hover:text-brand-600" onClick={(e) => e.stopPropagation()}>
                        {i.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono">{i.code}</span>
                        {i.spec && ` · ${i.spec}`}
                        {i.brand && ` · ${i.brand}`}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{i.category}</td>
                    <td className="px-4 py-3 text-slate-600">{i.location || "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-semibold tabular-nums">{fmtNum(i.quantity)}</span> <span className="text-slate-500">{i.unit}</span>
                      <div className="mt-0.5">
                        <StockBadge item={i} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <ConditionBadge condition={i.condition} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {fmtWhen(i.updatedAt)}
                      <br />
                      by {i.updatedBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

export default function ItemsPage() {
  return (
    <Suspense>
      <ItemsView />
    </Suspense>
  );
}
