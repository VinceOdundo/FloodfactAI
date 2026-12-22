import type { Metadata } from "next";
import { logout } from "@/app/desk/actions";
import { Logo } from "@/components/logo";
import { NavLinks } from "@/components/nav-links";
import { requireStaff } from "@/lib/auth";
import { one } from "@/lib/db";

export const metadata: Metadata = { title: { default: "Desk", template: "%s | Rekodi desk" }, robots: { index: false } };

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const open = (await one<{ n: number }>("select count(*)::int as n from rekodi.human_requests where status = 'open'"))!.n;
  return (
    <>
      <header className="on-ink bg-ink text-white">
        <div className="wrap flex flex-wrap items-center gap-x-8 py-1.5">
          <Logo href="/desk" suffix="desk" light />
          <nav aria-label="Desk" className="order-last flex basis-full gap-6 overflow-x-auto sm:order-none sm:basis-auto">
            <NavLinks links={[["/desk", "Queue"], ["/desk/inbox", open ? `Inbox (${open})` : "Inbox"], ["/desk/archive", "Archive"]]} light />
          </nav>
          <form action={logout} className="ml-auto flex items-center gap-4 text-[0.95rem]"><span className="hidden text-white/80 sm:inline">{staff.name}, {staff.role === "senior" ? "senior editor" : staff.role}</span><button className="min-h-11 underline underline-offset-4">Sign out</button></form>
        </div>
      </header>
      <main className="wrap grow py-8">{children}</main>
    </>
  );
}
