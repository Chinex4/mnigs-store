"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Item, ItemInput } from "@/lib/types";

const CACHE_KEY = "mnigs_items_cache_v1";
const QUEUE_KEY = "mnigs_offline_queue_v1";

type Queued = { clientId: string; payload: ItemInput; queuedAt: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined") {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears in-memory data
    window.location.href = "/login";
  }
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  return data as T;
}

/** True when the request never reached the server (offline, DNS, dropped connection). */
const isNetworkError = (e: unknown) => e instanceof TypeError;

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

type Ctx = {
  user: string;
  items: Item[];
  loading: boolean;
  error: string | null;
  online: boolean;
  queue: Queued[];
  syncing: boolean;
  refresh: () => Promise<void>;
  createItem: (input: ItemInput) => Promise<{ item: Item; queued: boolean }>;
  updateItem: (id: string, input: Partial<ItemInput>) => Promise<Item>;
  deleteItem: (id: string) => Promise<void>;
  adjustStock: (id: string, delta: number, reason: string) => Promise<Item>;
  syncQueue: () => Promise<void>;
};

const InventoryContext = createContext<Ctx | null>(null);

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used inside <InventoryProvider>");
  return ctx;
}

function pendingItem(q: Queued, user: string): Item {
  return {
    ...q.payload,
    _id: `pending-${q.clientId}`,
    code: "Pending",
    createdBy: user,
    updatedBy: user,
    createdAt: q.queuedAt,
    updatedAt: q.queuedAt,
  };
}

export function InventoryProvider({ user, children }: { user: string; children: React.ReactNode }) {
  const [serverItems, setServerItems] = useState<Item[]>([]);
  const [queue, setQueue] = useState<Queued[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  const saveItems = useCallback((next: Item[] | ((prev: Item[]) => Item[])) => {
    setServerItems((prev) => {
      const v = typeof next === "function" ? next(prev) : next;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(v));
      } catch {}
      return v;
    });
  }, []);

  const saveQueue = useCallback((next: Queued[] | ((prev: Queued[]) => Queued[])) => {
    setQueue((prev) => {
      const v = typeof next === "function" ? next(prev) : next;
      localStorage.setItem(QUEUE_KEY, JSON.stringify(v));
      return v;
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { items } = await api<{ items: Item[] }>("/api/items", { cache: "no-store" });
      saveItems(items);
      setError(null);
    } catch (e) {
      setError(isNetworkError(e) ? "You're offline — showing the last saved copy." : (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [saveItems]);

  const syncQueue = useCallback(async () => {
    if (syncingRef.current) return;
    const pending = readJSON<Queued[]>(QUEUE_KEY, []);
    if (pending.length === 0) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      for (const q of pending) {
        try {
          const { item } = await api<{ item: Item }>("/api/items", {
            method: "POST",
            body: JSON.stringify({ ...q.payload, clientId: q.clientId }),
          });
          saveQueue((prev) => prev.filter((p) => p.clientId !== q.clientId));
          saveItems((prev) => [item, ...prev.filter((i) => i._id !== item._id)]);
        } catch (e) {
          if (isNetworkError(e)) break; // still offline, try again later
          // Server rejected it (e.g. validation) — keep it in the queue so nothing is lost; surface the error.
          setError(`Couldn't sync "${q.payload.name}": ${(e as Error).message}`);
        }
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [saveItems, saveQueue]);

  // Load cache + queue first so the app works instantly (and offline), then fetch fresh data.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- hydrating from localStorage after mount */
    setServerItems(readJSON<Item[]>(CACHE_KEY, []));
    setQueue(readJSON<Queued[]>(QUEUE_KEY, []));
    setOnline(navigator.onLine);
    /* eslint-enable react-hooks/set-state-in-effect */
    refresh().then(syncQueue);

    const goOnline = () => {
      setOnline(true);
      syncQueue().then(refresh);
    };
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    const timer = setInterval(() => {
      if (readJSON<Queued[]>(QUEUE_KEY, []).length) syncQueue().then(refresh);
    }, 30_000);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
      clearInterval(timer);
    };
  }, [refresh, syncQueue]);

  const createItem = useCallback<Ctx["createItem"]>(
    async (input) => {
      const clientId = newId();
      try {
        const { item } = await api<{ item: Item }>("/api/items", {
          method: "POST",
          body: JSON.stringify({ ...input, clientId }),
        });
        saveItems((prev) => [item, ...prev]);
        return { item, queued: false };
      } catch (e) {
        if (!isNetworkError(e)) throw e;
        const q: Queued = { clientId, payload: input, queuedAt: new Date().toISOString() };
        saveQueue((prev) => [...prev, q]);
        return { item: pendingItem(q, user), queued: true };
      }
    },
    [saveItems, saveQueue, user],
  );

  const updateItem = useCallback<Ctx["updateItem"]>(
    async (id, input) => {
      if (id.startsWith("pending-")) {
        const clientId = id.slice(8);
        const current = readJSON<Queued[]>(QUEUE_KEY, []);
        const found = current.find((q) => q.clientId === clientId);
        if (!found) throw new Error("This record has already synced — refresh and try again.");
        const nq = { ...found, payload: { ...found.payload, ...input } };
        saveQueue(current.map((q) => (q.clientId === clientId ? nq : q)));
        return pendingItem(nq, user);
      }
      const { item } = await api<{ item: Item }>(`/api/items/${id}`, { method: "PATCH", body: JSON.stringify(input) });
      saveItems((prev) => prev.map((i) => (i._id === id ? item : i)));
      return item;
    },
    [saveItems, saveQueue, user],
  );

  const deleteItem = useCallback<Ctx["deleteItem"]>(
    async (id) => {
      if (id.startsWith("pending-")) {
        saveQueue((prev) => prev.filter((q) => q.clientId !== id.slice(8)));
        return;
      }
      await api(`/api/items/${id}`, { method: "DELETE" });
      saveItems((prev) => prev.filter((i) => i._id !== id));
    },
    [saveItems, saveQueue],
  );

  const adjustStock = useCallback<Ctx["adjustStock"]>(
    async (id, delta, reason) => {
      if (id.startsWith("pending-")) throw new Error("Wait for this record to sync before moving stock.");
      const { item } = await api<{ item: Item }>(`/api/items/${id}/adjust`, {
        method: "POST",
        body: JSON.stringify({ delta, reason }),
      });
      saveItems((prev) => prev.map((i) => (i._id === id ? item : i)));
      return item;
    },
    [saveItems],
  );

  const items = useMemo(() => [...queue.map((q) => pendingItem(q, user)).reverse(), ...serverItems], [queue, serverItems, user]);

  const value = useMemo<Ctx>(
    () => ({
      user,
      items,
      loading,
      error,
      online,
      queue,
      syncing,
      refresh,
      createItem,
      updateItem,
      deleteItem,
      adjustStock,
      syncQueue,
    }),
    [user, items, loading, error, online, queue, syncing, refresh, createItem, updateItem, deleteItem, adjustStock, syncQueue],
  );

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}
