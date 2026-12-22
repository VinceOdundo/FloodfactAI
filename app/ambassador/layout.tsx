import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OfflineNotice } from "@/components/ambassador/connection";
import { RegisterServiceWorker } from "@/components/ambassador/register-service-worker";
import { Brand } from "@/components/brand/logo";
import { signOut } from "@/lib/actions/auth";
import { getSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config/env";

export default async function AmbassadorLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session || session.role !== "ambassador") redirect("/login");

  return (
    <div className="min-h-screen bg-background">
      <RegisterServiceWorker />
      <header className="on-dark sticky top-0 z-10 bg-brand-950 text-cream">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Link href="/ambassador" className="flex min-h-11 items-center"><Brand /></Link>
          <form action={signOut}><button className="min-h-11 text-base text-cream-dim hover:text-cream hover:underline">Sign out</button></form>
        </div>
        <OfflineNotice />
      </header>
      <main className="mx-auto max-w-lg px-4 pt-6 pb-20">
        {isDemoMode() && <p className="mb-5 text-base text-foreground/80"><strong>Sample data.</strong> Nothing here describes real conditions.</p>}
        {children}
      </main>
    </div>
  );
}
