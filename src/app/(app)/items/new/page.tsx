"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ItemForm } from "@/components/item-form";
import { PageHeader, fmtNum } from "@/components/ui";
import type { Item } from "@/lib/types";

export default function NewItemPage() {
  const router = useRouter();
  const [session, setSession] = useState<{ item: Item; queued: boolean }[]>([]);

  return (
    <>
      <PageHeader title="Record new item" subtitle="Fill in what the technician tells you. Only the name and quantity are required." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ItemForm
            allowAddAnother
            onSaved={(item, { addAnother, queued }) => {
              setSession((s) => [{ item, queued }, ...s]);
              if (!addAnother) router.push(queued ? "/items" : `/items/${item._id}`);
            }}
          />
        </div>
        <aside className="card h-fit">
          <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold">
            Recorded this session <span className="text-slate-500">({session.length})</span>
          </h2>
          {session.length === 0 ? (
            <p className="px-4 py-6 text-sm text-slate-500">Items you save will show up here so you can keep track while you go round the store.</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
              {session.map(({ item, queued }) => (
                <li key={item._id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    {queued ? (
                      <p className="truncate font-medium">{item.name}</p>
                    ) : (
                      <Link href={`/items/${item._id}`} className="block truncate font-medium hover:text-brand-600">
                        {item.name}
                      </Link>
                    )}
                    <p className="truncate text-xs text-slate-500">
                      {queued ? "Saved on this phone — will sync" : item.code} {item.spec && `· ${item.spec}`}
                    </p>
                  </div>
                  <span className="shrink-0 tabular-nums text-slate-700">
                    {fmtNum(item.quantity)} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}
