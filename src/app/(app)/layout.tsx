import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { InventoryProvider } from "@/components/inventory-provider";
import { getSession } from "@/lib/server";

async function SignedIn({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  return (
    <InventoryProvider user={session.name}>
      <AppShell>{children}</AppShell>
    </InventoryProvider>
  );
}

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" aria-label="Loading" />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Splash />}>
      <SignedIn>{children}</SignedIn>
    </Suspense>
  );
}
