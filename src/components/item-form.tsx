"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { CATEGORIES, CONDITIONS, UNITS, type Item, type ItemInput } from "@/lib/types";
import { useInventory } from "./inventory-provider";
import { fmtNum } from "./ui";

const EMPTY: ItemInput = {
  name: "",
  category: "",
  brand: "",
  spec: "",
  quantity: 0,
  unit: "pcs",
  minQuantity: 0,
  location: "",
  condition: "New",
  unitCost: null,
  notes: "",
};

type FormState = Omit<ItemInput, "quantity" | "minQuantity" | "unitCost"> & {
  quantity: string;
  minQuantity: string;
  unitCost: string;
};

const toForm = (i: ItemInput): FormState => ({
  ...i,
  quantity: i.quantity ? String(i.quantity) : "",
  minQuantity: i.minQuantity ? String(i.minQuantity) : "",
  unitCost: i.unitCost != null ? String(i.unitCost) : "",
});

function uniq(values: string[]) {
  const seen = new Map<string, string>();
  for (const v of values) if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function ItemForm({
  initial,
  onSaved,
  submitLabel = "Save item",
  allowAddAnother = false,
}: {
  initial?: Item;
  onSaved: (item: Item, opts: { addAnother: boolean; queued: boolean }) => void;
  submitLabel?: string;
  allowAddAnother?: boolean;
}) {
  const { items, createItem, updateItem } = useInventory();
  const [form, setForm] = useState<FormState>(() => toForm(initial ?? EMPTY));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(Boolean(initial?.unitCost || initial?.notes || initial?.minQuantity));
  const nameRef = useRef<HTMLInputElement>(null);
  const addAnotherRef = useRef(false);

  const suggestions = useMemo(
    () => ({
      names: uniq(items.map((i) => i.name)),
      categories: uniq([...CATEGORIES, ...items.map((i) => i.category)]),
      brands: uniq(items.map((i) => i.brand)),
      locations: uniq(items.map((i) => i.location)),
      units: uniq([...UNITS, ...items.map((i) => i.unit)]),
    }),
    [items],
  );

  // Warn when the item looks already recorded, so stock gets added instead of duplicated.
  const similar = useMemo(() => {
    const n = form.name.trim().toLowerCase();
    if (initial || n.length < 3) return [];
    return items
      .filter((i) => i.name.toLowerCase().includes(n) || n.includes(i.name.toLowerCase()))
      .filter((i) => !form.spec || !i.spec || i.spec.toLowerCase() === form.spec.trim().toLowerCase())
      .slice(0, 3);
  }, [form.name, form.spec, items, initial]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const addAnother = addAnotherRef.current;
    addAnotherRef.current = false;
    setError(null);
    if (!form.name.trim()) return setError("Item name is required.");
    if (form.quantity === "" || Number(form.quantity) < 0) return setError("Enter how many there are (0 or more).");

    const payload: ItemInput = {
      ...form,
      name: form.name.trim(),
      category: form.category.trim() || "Other",
      quantity: Number(form.quantity),
      minQuantity: Number(form.minQuantity) || 0,
      unitCost: form.unitCost === "" ? null : Number(form.unitCost),
    };
    setSaving(true);
    try {
      if (initial) {
        const item = await updateItem(initial._id, payload);
        onSaved(item, { addAnother: false, queued: false });
      } else {
        const { item, queued } = await createItem(payload);
        onSaved(item, { addAnother, queued });
        if (addAnother) {
          // Keep category, location, condition and unit — the next item is usually from the same shelf.
          setForm((f) => ({ ...toForm(EMPTY), category: f.category, location: f.location, condition: f.condition, unit: f.unit }));
          nameRef.current?.focus();
        }
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-5 p-4 sm:p-6">
      <datalist id="dl-names">{suggestions.names.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="dl-categories">{suggestions.categories.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="dl-brands">{suggestions.brands.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="dl-locations">{suggestions.locations.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="dl-units">{suggestions.units.map((v) => <option key={v} value={v} />)}</datalist>

      <div>
        <label className="label" htmlFor="name">
          Item name <span className="text-accent-500">*</span>
        </label>
        <input
          id="name"
          ref={nameRef}
          className="input"
          list="dl-names"
          autoFocus={!initial}
          autoComplete="off"
          placeholder="e.g. Single-core cable, MCB, LED bulb"
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
        />
        {similar.length > 0 && (
          <div className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <p className="font-medium">Already recorded? If it&apos;s the same item, add stock to it instead:</p>
            <ul className="mt-1 space-y-0.5">
              {similar.map((s) => (
                <li key={s._id}>
                  <Link href={`/items/${s._id}`} className="underline underline-offset-2 hover:text-amber-700">
                    {s.name}
                    {s.spec && ` · ${s.spec}`}
                    {s.location && ` · ${s.location}`}
                  </Link>{" "}
                  — {fmtNum(s.quantity)} {s.unit}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="category">Category</label>
          <input id="category" className="input" list="dl-categories" placeholder="Pick or type a category" value={form.category} onChange={(e) => set("category", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="spec">Size / rating / model</label>
          <input id="spec" className="input" placeholder="e.g. 2.5mm², 13A, 60W, 3-phase" value={form.spec} onChange={(e) => set("spec", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="brand">Brand / make</label>
          <input id="brand" className="input" list="dl-brands" placeholder="e.g. Nigerchin, Schneider, Coleman" value={form.brand} onChange={(e) => set("brand", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="location">Location in store</label>
          <input id="location" className="input" list="dl-locations" placeholder="e.g. Store A · Shelf 3" value={form.location} onChange={(e) => set("location", e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="quantity">
            Quantity <span className="text-accent-500">*</span>
          </label>
          <input id="quantity" className="input tabular-nums" type="number" inputMode="decimal" min={0} step="any" placeholder="0" value={form.quantity} onChange={(e) => set("quantity", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="unit">Unit</label>
          <input id="unit" className="input" list="dl-units" value={form.unit} onChange={(e) => set("unit", e.target.value)} />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <span className="label">Condition</span>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
            {CONDITIONS.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => set("condition", c)}
                className={`rounded-md px-1 py-1.5 text-xs font-semibold transition ${
                  form.condition === c ? (c === "Faulty" ? "bg-accent-500 text-white shadow" : "bg-white text-brand-700 shadow") : "text-slate-600"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!showMore ? (
        <button type="button" onClick={() => setShowMore(true)} className="text-sm font-medium text-brand-600 hover:underline">
          + Reorder level, unit cost and notes
        </button>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="minQuantity">Reorder level</label>
            <input id="minQuantity" className="input tabular-nums" type="number" inputMode="decimal" min={0} step="any" placeholder="Alert when stock falls to…" value={form.minQuantity} onChange={(e) => set("minQuantity", e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="unitCost">Unit cost (₦)</label>
            <input id="unitCost" className="input tabular-nums" type="number" inputMode="decimal" min={0} step="any" placeholder="Optional" value={form.unitCost} onChange={(e) => set("unitCost", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">Notes</label>
            <textarea id="notes" className="input min-h-20" placeholder="Anything the technician mentioned: serial no., what it's used for, faults…" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>
      )}

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700 ring-1 ring-red-200">{error}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        {allowAddAnother && (
          <button type="submit" disabled={saving} className="btn-secondary" onClick={() => (addAnotherRef.current = false)}>
            Save & close
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="btn-primary"
          onClick={() => (addAnotherRef.current = allowAddAnother)}
        >
          {saving ? "Saving…" : allowAddAnother ? "Save & record next" : submitLabel}
        </button>
      </div>
    </form>
  );
}
