"use client";

import { useEffect, useMemo, useState } from "react";
import { ActivityList } from "@/components/activity-list";
import { api } from "@/components/inventory-provider";
import { Empty, PageHeader } from "@/components/ui";
import type { Activity } from "@/lib/types";

const FILTERS = [
  ["", "All"],
  ["created", "Recorded"],
  ["stock_in", "Stock in"],
  ["stock_out", "Taken out"],
  ["updated", "Edited"],
  ["deleted", "Deleted"],
] as const;

export default function ActivityPage() {
  const [activity, setActivity] = useState<Activity[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [person, setPerson] = useState("");

  useEffect(() => {
    api<{ activity: Activity[] }>("/api/activity?limit=500")
      .then((r) => setActivity(r.activity))
      .catch((e) => setError(e instanceof TypeError ? "You're offline. The activity log needs a connection." : e.message));
  }, []);

  const people = useMemo(() => [...new Set((activity ?? []).map((a) => a.by))].sort(), [activity]);
  const shown = (activity ?? []).filter((a) => (!filter || a.action === filter) && (!person || a.by === person));

  return (
    <>
      <PageHeader title="Activity log" subtitle="Every item recorded, edited, moved or deleted — and who did it." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition ${
              filter === k ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
        {people.length > 1 && (
          <select className="input ml-auto w-auto" value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Person">
            <option value="">Everyone</option>
            {people.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
      </div>
      {error ? (
        <Empty title="Couldn't load the log">{error}</Empty>
      ) : activity === null ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : shown.length === 0 ? (
        <Empty title="Nothing here yet" />
      ) : (
        <div className="card">
          <ActivityList activity={shown} />
        </div>
      )}
    </>
  );
}
