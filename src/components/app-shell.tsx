"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useInventory } from "./inventory-provider";

const NAV = [
  { href: "/", label: "Dashboard", icon: "M3 12l9-9 9 9M5 10v10h5v-6h4v6h5V10" },
  { href: "/items", label: "Inventory", icon: "M4 6h16M4 12h16M4 18h16" },
  { href: "/items/new", label: "Record", icon: "M12 5v14M5 12h14", primary: true },
  { href: "/activity", label: "Activity", icon: "M12 8v4l3 3M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
];

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={d} />
    </svg>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/items") return pathname === "/items" || (pathname.startsWith("/items/") && pathname !== "/items/new");
  return pathname === href;
}

async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears in-memory data
  window.location.href = "/login";
}

function SyncStatus() {
  const { online, queue, syncing, syncQueue, error } = useInventory();
  if (online && queue.length === 0 && !error) return null;
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-sm font-medium ${
        !online ? "bg-slate-800 text-white" : queue.length ? "bg-violet-600 text-white" : "bg-amber-100 text-amber-900"
      }`}
    >
      {!online ? (
        <span>
          Offline — you can keep recording.
          {queue.length > 0 && ` ${queue.length} record${queue.length > 1 ? "s" : ""} will sync when signal returns.`}
        </span>
      ) : queue.length > 0 ? (
        <>
          <span>
            {syncing ? "Syncing" : "Waiting to sync"} {queue.length} record{queue.length > 1 ? "s" : ""}…
          </span>
          {!syncing && (
            <button onClick={() => syncQueue()} className="rounded bg-white/20 px-2 py-0.5 underline-offset-2 hover:bg-white/30">
              Sync now
            </button>
          )}
        </>
      ) : (
        <span>{error}</span>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user } = useInventory();

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-200 px-5 py-4">
          <Image src="/mnigs-logo.webp" alt="MNIGS Nigeria Limited" width={160} height={58} priority />
          <p className="mt-2 text-xs font-medium uppercase tracking-wider text-slate-500">Store inventory</p>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive(pathname, n.href) ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon d={n.icon} />
              {n.label === "Record" ? "Record new item" : n.label}
            </Link>
          ))}
          <a href="/api/export" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
            <Icon d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16" />
            Export to Excel (CSV)
          </a>
        </nav>
        <div className="border-t border-slate-200 p-4 text-sm">
          <p className="text-slate-500">Signed in as</p>
          <p className="truncate font-semibold text-slate-800">{user}</p>
          <button onClick={logout} className="mt-2 text-sm font-medium text-brand-600 hover:underline">
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <Image src="/mnigs-logo.webp" alt="MNIGS" width={96} height={35} priority />
          <div className="flex items-center gap-3 text-sm">
            <span className="max-w-[8rem] truncate text-slate-600">{user}</span>
            <button onClick={logout} className="font-medium text-brand-600">
              Sign out
            </button>
          </div>
        </header>
        <div className="sticky top-[53px] z-10 lg:top-0">
          <SyncStatus />
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">{children}</main>

        {/* Mobile bottom nav */}
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white lg:hidden">
          <div className="grid grid-cols-4">
            {NAV.map((n) =>
              n.primary ? (
                <Link key={n.href} href={n.href} className="flex flex-col items-center justify-center py-1.5">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-full text-white shadow ${pathname === n.href ? "bg-brand-700" : "bg-brand-600"}`}>
                    <Icon d={n.icon} className="h-6 w-6" />
                  </span>
                </Link>
              ) : (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${isActive(pathname, n.href) ? "text-brand-600" : "text-slate-500"}`}
                >
                  <Icon d={n.icon} />
                  {n.label}
                </Link>
              ),
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
