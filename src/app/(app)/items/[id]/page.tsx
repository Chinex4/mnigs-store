"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ActivityList } from "@/components/activity-list";
import { ApiError, api, useInventory } from "@/components/inventory-provider";
import { ItemForm } from "@/components/item-form";
import { ConditionBadge, PageHeader, StockBadge, fmtNaira, fmtNum, fmtWhen } from "@/components/ui";
import type { Activity, Item } from "@/lib/types";

function StockMover({ item, onDone }: { item: Item; onDone: () => void }) {
  const { adjustStock } = useInventory();
  const [mode, setMode] = useState<"in" | "out">("out");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount);
    if (!n || n <= 0) return setMsg({ ok: false, text: "Enter a quantity greater than 0." });
    setBusy(true);
    setMsg(null);
    try {
      const updated = await adjustStock(item._id, mode === "in" ? n : -n, reason);
      setMsg({ ok: true, text: `Done — now ${fmtNum(updated.quantity)} ${updated.unit}.` });
      setAmount("");
      setReason("");
      onDone();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof TypeError ? "No connection — stock moves need signal." : (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <h2 className="font-semibold">Move stock</h2>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        {(["out", "in"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-md py-2 text-sm font-semibold transition ${
              mode === m ? (m === "in" ? "bg-emerald-600 text-white shadow" : "bg-amber-500 text-white shadow") : "text-slate-600"
            }`}
          >
            {m === "in" ? "＋ Stock in" : "－ Take out"}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input className="input tabular-nums" type="number" inputMode="decimal" min={0} step="any" placeholder={`How many ${item.unit}?`} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <input
        className="input"
        placeholder={mode === "in" ? "Source (e.g. new purchase, returned from site)" : "Reason (e.g. issued to Emeka for Lekki job)"}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      {msg && <p className={`text-sm font-medium ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>}
      <button disabled={busy} className={`btn w-full text-white ${mode === "in" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-amber-500 hover:bg-amber-600"}`}>
        {busy ? "Saving…" : mode === "in" ? "Add to stock" : "Remove from stock"}
      </button>
    </form>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{children || "—"}</dd>
    </div>
  );
}

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { items, deleteItem } = useInventory();
  const cached = items.find((i) => i._id === id) ?? null;
  const [item, setItem] = useState<Item | null>(cached);
  const [history, setHistory] = useState<Activity[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const isPending = id.startsWith("pending-");

  const load = useCallback(async () => {
    if (id.startsWith("pending-")) return;
    try {
      const r = await api<{ item: Item; history: Activity[] }>(`/api/items/${id}`);
      setItem(r.item);
      setHistory(r.history);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true);
    }
  }, [id]);

  useEffect(() => {
    if (id.startsWith("pending-")) return;
    let cancelled = false;
    api<{ item: Item; history: Activity[] }>(`/api/items/${id}`)
      .then((r) => {
        if (cancelled) return;
        setItem(r.item);
        setHistory(r.history);
      })
      .catch((e) => {
        if (!cancelled && e instanceof ApiError && e.status === 404) setNotFound(true);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Keep in sync with edits made through the shared store (e.g. stock moves, offline edits).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirror the shared store
    if (cached) setItem(cached);
  }, [cached]);

  if (notFound || (isPending && !cached)) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold">This item isn&apos;t here any more.</p>
        <p className="mt-1 text-sm text-slate-500">It may have been deleted{isPending ? " or already synced" : ""}.</p>
        <Link href="/items" className="btn-primary mt-4">Back to inventory</Link>
      </div>
    );
  }
  if (!item) return <p className="text-sm text-slate-500">Loading…</p>;

  if (editing) {
    return (
      <>
        <PageHeader title={`Edit ${item.name}`} subtitle={<span className="font-mono">{item.code}</span>} />
        <div className="max-w-3xl">
          <ItemForm
            initial={item}
            submitLabel="Save changes"
            onSaved={(updated) => {
              setItem(updated);
              setEditing(false);
              load();
            }}
          />
          <button onClick={() => setEditing(false)} className="btn-secondary mt-3">Cancel</button>
        </div>
      </>
    );
  }

  return (
    <>
      <Link href="/items" className="mb-3 inline-block text-sm font-medium text-slate-500 hover:text-brand-600">
        ← Inventory
      </Link>
      <PageHeader
        title={item.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{item.code}</span>
            <ConditionBadge condition={item.condition} />
            <StockBadge item={item} />
          </span>
        }
        actions={
          <>
            <button onClick={() => setEditing(true)} className="btn-secondary">Edit</button>
            <button onClick={() => setConfirmDelete(true)} className="btn-secondary text-red-600">Delete</button>
          </>
        }
      />

      {confirmDelete && (
        <div className="mb-5 rounded-xl bg-red-50 p-4 ring-1 ring-red-200">
          <p className="font-semibold text-red-800">Delete “{item.name}”?</p>
          <p className="mt-1 text-sm text-red-700">It will be removed from the inventory. The activity log keeps a note that it was deleted.</p>
          {deleteError && <p className="mt-2 text-sm font-medium text-red-700">{deleteError}</p>}
          <div className="mt-3 flex gap-2">
            <button
              className="btn-danger"
              onClick={async () => {
                try {
                  await deleteItem(item._id);
                  router.push("/items");
                } catch (e) {
                  setDeleteError((e as Error).message);
                }
              }}
            >
              Yes, delete
            </button>
            <button className="btn-secondary" onClick={() => setConfirmDelete(false)}>Keep it</button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-4 sm:p-6">
            <div className="mb-5 flex items-baseline gap-2">
              <span className="text-4xl font-bold tabular-nums">{fmtNum(item.quantity)}</span>
              <span className="text-lg text-slate-500">{item.unit} in stock</span>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              <Detail label="Category">{item.category}</Detail>
              <Detail label="Size / rating / model">{item.spec}</Detail>
              <Detail label="Brand / make">{item.brand}</Detail>
              <Detail label="Location">{item.location}</Detail>
              <Detail label="Reorder level">{item.minQuantity ? `${fmtNum(item.minQuantity)} ${item.unit}` : ""}</Detail>
              <Detail label="Unit cost">{item.unitCost != null ? fmtNaira(item.unitCost) : ""}</Detail>
              {item.unitCost != null && <Detail label="Stock value">{fmtNaira(item.unitCost * item.quantity)}</Detail>}
              <Detail label="Recorded">
                {fmtWhen(item.createdAt)} by {item.createdBy}
              </Detail>
              <Detail label="Last updated">
                {fmtWhen(item.updatedAt)} by {item.updatedBy}
              </Detail>
            </dl>
            {item.notes && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{item.notes}</p>
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="border-b border-slate-100 px-4 py-3 font-semibold">History</h2>
            {isPending ? (
              <p className="px-4 py-6 text-sm text-slate-500">Saved on this device. History starts once it syncs.</p>
            ) : history.length === 0 ? (
              <p className="px-4 py-6 text-sm text-slate-500">No history yet.</p>
            ) : (
              <ActivityList activity={history} showItem={false} />
            )}
          </section>
        </div>

        <div>
          {isPending ? (
            <div className="card p-4 text-sm text-slate-600">This record hasn&apos;t synced yet. You can move stock once it reaches the server.</div>
          ) : (
            <StockMover item={item} onDone={load} />
          )}
        </div>
      </div>
    </>
  );
}
