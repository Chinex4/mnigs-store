"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ActivityList } from "@/components/activity-list";
import { api, useInventory } from "@/components/inventory-provider";
import { Empty, PageHeader, StatCard, fmtNaira, fmtNum } from "@/components/ui";
import { isLowStock, type Activity } from "@/lib/types";

export default function DashboardPage() {
  const { items, loading, user } = useInventory();
  const [activity, setActivity] = useState<Activity[] | null>(null);

  useEffect(() => {
    api<{ activity: Activity[] }>("/api/activity?limit=8")
      .then((r) => setActivity(r.activity))
      .catch(() => setActivity([]));
  }, [items.length]);

  const stats = useMemo(() => {
    const byCategory = new Map<string, { count: number; qty: number }>();
    const locations = new Set<string>();
    let value = 0;
    let costed = 0;
    for (const i of items) {
      const c = byCategory.get(i.category) ?? { count: 0, qty: 0 };
      c.count++;
      c.qty += i.quantity;
      byCategory.set(i.category, c);
      if (i.location) locations.add(i.location.toLowerCase());
      if (i.unitCost != null) {
        value += i.unitCost * i.quantity;
        costed++;
      }
    }
    const low = items.filter((i) => isLowStock(i) && i.quantity > 0);
    const out = items.filter((i) => i.quantity === 0);
    const faulty = items.filter((i) => i.condition === "Faulty");
    const today = new Date().toDateString();
    const recordedToday = items.filter((i) => new Date(i.createdAt).toDateString() === today).length;
    return {
      categories: [...byCategory.entries()].sort((a, b) => b[1].count - a[1].count),
      locations: locations.size,
      value,
      costed,
      low,
      out,
      faulty,
      recordedToday,
    };
  }, [items]);

  const maxCat = stats.categories[0]?.[1].count ?? 1;
  const attention = [...stats.out, ...stats.low].slice(0, 8);

  return (
    <>
      <PageHeader
        title={`Hello, ${user.split(" ")[0]}`}
        subtitle="Everything in the office stores at a glance."
        actions={
          <Link href="/items/new" className="btn-primary">
            + Record new item
          </Link>
        }
      />

      {!loading && items.length === 0 ? (
        <Empty title="No items recorded yet">
          Start recording what&apos;s in the store.{" "}
          <Link href="/items/new" className="font-semibold text-brand-600 hover:underline">
            Record the first item →
          </Link>
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Items recorded" value={fmtNum(items.length)} hint={`${stats.recordedToday} added today`} href="/items" />
            <StatCard label="Categories" value={stats.categories.length} hint={`${stats.locations} storage location${stats.locations === 1 ? "" : "s"}`} />
            <StatCard
              label="Low stock"
              value={stats.low.length}
              hint={`${stats.out.length} out of stock`}
              tone={stats.low.length + stats.out.length ? "warn" : "default"}
              href="/items?stock=low"
            />
            <StatCard
              label="Faulty items"
              value={stats.faulty.length}
              hint="Needs repair or disposal"
              tone={stats.faulty.length ? "danger" : "default"}
              href="/items?condition=Faulty"
            />
          </div>

          {stats.costed > 0 && (
            <div className="card mt-3 flex flex-wrap items-baseline justify-between gap-2 p-4">
              <p className="text-sm text-slate-500">Estimated stock value ({stats.costed} items with a unit cost)</p>
              <p className="text-xl font-bold tabular-nums">{fmtNaira(stats.value)}</p>
            </div>
          )}

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            <section className="card lg:col-span-3">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="font-semibold">Needs attention</h2>
                <Link href="/items?stock=low" className="text-sm font-medium text-brand-600 hover:underline">
                  View all
                </Link>
              </div>
              {attention.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">
                  Nothing is low. Set a <em>reorder level</em> on items to get alerts here.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {attention.map((i) => (
                    <li key={i._id}>
                      <Link href={`/items/${i._id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{i.name}</p>
                          <p className="truncate text-xs text-slate-500">
                            {[i.spec, i.location].filter(Boolean).join(" · ") || i.category}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`text-sm font-bold tabular-nums ${i.quantity === 0 ? "text-red-600" : "text-amber-600"}`}>
                            {fmtNum(i.quantity)} {i.unit}
                          </p>
                          <p className="text-xs text-slate-500">reorder at {fmtNum(i.minQuantity)}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card lg:col-span-2">
              <h2 className="border-b border-slate-100 px-4 py-3 font-semibold">By category</h2>
              <ul className="space-y-3 p-4">
                {stats.categories.map(([cat, c]) => (
                  <li key={cat}>
                    <Link href={`/items?category=${encodeURIComponent(cat)}`} className="group block">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-slate-700 group-hover:text-brand-600">{cat}</span>
                        <span className="tabular-nums text-slate-500">{c.count}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100">
                        <div className="h-2 rounded-full bg-brand-500" style={{ width: `${(c.count / maxCat) * 100}%` }} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="card mt-6">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="font-semibold">Recent activity</h2>
              <Link href="/activity" className="text-sm font-medium text-brand-600 hover:underline">
                Full log
              </Link>
            </div>
            {activity === null ? (
              <p className="px-4 py-6 text-sm text-slate-500">Loading…</p>
            ) : activity.length === 0 ? (
              <p className="px-4 py-6 text-sm text-slate-500">No activity yet.</p>
            ) : (
              <ActivityList activity={activity} />
            )}
          </section>
        </>
      )}
    </>
  );
}
