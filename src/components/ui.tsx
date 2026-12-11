import Link from "next/link";
import { isLowStock, type Item } from "@/lib/types";

export const fmtNum = (n: number) => new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2 }).format(n);
export const fmtNaira = (n: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);

export function fmtWhen(iso: string) {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  return d.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

const conditionStyles: Record<string, string> = {
  New: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  Good: "bg-sky-50 text-sky-700 ring-sky-600/20",
  Fair: "bg-amber-50 text-amber-700 ring-amber-600/20",
  Faulty: "bg-red-50 text-red-700 ring-red-600/20",
};

export function Badge({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>
      {children}
    </span>
  );
}

export function ConditionBadge({ condition }: { condition: string }) {
  return <Badge className={conditionStyles[condition] ?? conditionStyles.Good}>{condition}</Badge>;
}

export function StockBadge({ item }: { item: Item }) {
  if (item._id.startsWith("pending-")) return <Badge className="bg-violet-50 text-violet-700 ring-violet-600/20">Not synced</Badge>;
  if (item.quantity === 0) return <Badge className="bg-red-50 text-red-700 ring-red-600/20">Out of stock</Badge>;
  if (isLowStock(item)) return <Badge className="bg-amber-50 text-amber-800 ring-amber-600/20">Low stock</Badge>;
  return null;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "default" | "warn" | "danger";
  href?: string;
}) {
  const toneCls = tone === "danger" ? "text-red-600" : tone === "warn" ? "text-amber-600" : "text-slate-900";
  const body = (
    <>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${toneCls}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="card block p-4 transition hover:border-brand-500">
      {body}
    </Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <p className="font-semibold text-slate-800">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  );
}
