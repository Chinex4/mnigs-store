"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill from this device
    setName(localStorage.getItem("mnigs_last_name") ?? "");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't sign in.");
      localStorage.setItem("mnigs_last_name", name.trim());
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
    } catch (err) {
      setError(err instanceof TypeError ? "No connection. Sign-in needs signal." : (err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-brand-50 to-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Image src="/mnigs-logo.webp" alt="MNIGS Nigeria Limited" width={220} height={80} priority />
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6">
          <div>
            <h1 className="text-lg font-bold">Store inventory</h1>
            <p className="text-sm text-slate-500">Sign in to view and record items.</p>
          </div>
          <div>
            <label className="label" htmlFor="name">Your name</label>
            <input id="name" className="input" autoComplete="name" placeholder="So records show who made them" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="code">Access code</label>
            <input id="code" className="input" type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} required />
          </div>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          <button disabled={busy} className="btn-primary w-full">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-slate-500">MNIGS Nigeria Limited · Consultants &amp; Engineers</p>
      </div>
    </main>
  );
}
