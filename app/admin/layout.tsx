import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminMobileNav } from "@/components/admin/admin-mobile-nav";
import { SidebarNav } from "@/components/admin/sidebar-nav";
import { Brand } from "@/components/brand/logo";
import { signOut } from "@/lib/actions/auth";
import { getSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config/env";
import { listEscalations } from "@/lib/data/queries/admin";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session || session.role !== "admin") redirect("/login");
  const open = (await listEscalations()).filter((e) => e.status !== "resolved").length;

  return (
    <div data-surface="ops" className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="on-dark sticky top-0 hidden h-screen flex-col bg-brand-950 p-4 text-cream lg:flex">
        <Link href="/admin" className="mb-6 flex min-h-11 items-center pl-1"><Brand suffix="Ops" /></Link>
        <SidebarNav open={open} />
        <div className="mt-auto border-t border-cream/15 pt-4 pl-3">
          <p className="text-[0.95rem]">{session.displayName}</p>
          <form action={signOut}><button className="min-h-9 text-[0.95rem] text-cream-dim hover:text-cream hover:underline">Sign out</button></form>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="on-dark sticky top-0 z-[1100] flex h-14 items-center justify-between bg-brand-950 px-4 text-cream lg:hidden">
          <Link href="/admin" className="flex min-h-11 items-center"><Brand suffix="Ops" /></Link>
          <AdminMobileNav open={open} />
        </header>
        {isDemoMode() && <p className="bg-[#f3d27a] px-4 py-2 text-[0.95rem] text-brand-950 sm:px-8"><strong>Sample data.</strong> Nothing here describes real conditions in Mukuru.</p>}
        <main className="mx-auto w-full max-w-7xl px-4 pt-7 pb-16 sm:px-8">{children}</main>
        <form action={signOut} className="px-4 pb-8 lg:hidden"><button className="min-h-11 text-link">Sign out</button></form>
      </div>
    </div>
  );
}
