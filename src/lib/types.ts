// Shared between server and client. No server-only imports here.

export const CATEGORIES = [
  "Cables & Wires",
  "Switches & Sockets",
  "Lighting",
  "Breakers & Distribution",
  "Conduits & Trunking",
  "Fittings & Accessories",
  "Meters & Testers",
  "Tools",
  "Motors & Generators",
  "Safety & PPE",
  "Other",
] as const;

export const UNITS = ["pcs", "m", "rolls", "coils", "boxes", "packs", "sets", "pairs", "litres", "kg"] as const;

export const CONDITIONS = ["New", "Good", "Fair", "Faulty"] as const;

export type Condition = (typeof CONDITIONS)[number];

export type Item = {
  _id: string;
  code: string; // short human-friendly ID, e.g. MNG-0042
  name: string;
  category: string;
  brand: string;
  spec: string; // size / rating / model, e.g. "2.5mm²", "13A", "60W"
  quantity: number;
  unit: string;
  minQuantity: number; // low-stock threshold (0 = no alert)
  location: string; // store / shelf / bin
  condition: Condition;
  unitCost: number | null; // optional, Naira
  notes: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
};

export type ItemInput = Omit<Item, "_id" | "code" | "createdBy" | "updatedBy" | "createdAt" | "updatedAt">;

export type ActivityAction = "created" | "updated" | "deleted" | "stock_in" | "stock_out";

export type Activity = {
  _id: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  action: ActivityAction;
  by: string;
  at: string;
  delta?: number; // for stock moves
  quantityAfter?: number;
  reason?: string;
  changes?: { field: string; from: unknown; to: unknown }[];
};

export function isLowStock(i: Pick<Item, "quantity" | "minQuantity">): boolean {
  return i.minQuantity > 0 && i.quantity <= i.minQuantity;
}
