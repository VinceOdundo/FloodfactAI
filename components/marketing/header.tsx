"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Phone, X } from "lucide-react";
import { Brand } from "@/components/brand/logo";
import { EMERGENCY } from "@/lib/config/emergency";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/alerts", label: "Alerts" },
  { href: "/#river", label: "River map" },
  { href: "/#rules", label: "How it decides" },
  { href: "/blog", label: "Field notes" },
];

export function MarketingHeader() {
  const path = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const isOn = (href: string) => path === href || path.startsWith(`${href}/`);

  useEffect(() => {
    if (open) menu.current?.showModal();
    else menu.current?.close();
  }, [open]);

  return (
    <header className="on-dark sticky top-0 z-40 bg-brand-950 text-cream">
      <div className="wrap flex h-16 items-center justify-between gap-6">
        <Link href="/" className="flex min-h-11 items-center"><Brand /></Link>
        <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={isOn(n.href) ? "page" : undefined}
              className={cn("flex min-h-11 items-center border-b-2 text-[0.95rem] font-medium", isOn(n.href) ? "border-water" : "border-transparent text-cream-dim hover:text-cream")}>
              {n.label}
            </Link>
          ))}
          <Link href="/report" className="flex min-h-10 items-center rounded-md bg-cream px-4 text-[0.95rem] font-semibold text-brand-950 hover:bg-white">Report a flood</Link>
        </nav>
        <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)} className="-mr-2.5 flex size-11 items-center justify-center md:hidden">
          <Menu className="size-6" />
        </button>
      </div>

      <dialog ref={menu} aria-label="Menu" onClose={() => setOpen(false)}
        className="on-dark m-0 h-dvh max-h-none w-full max-w-none bg-brand-950 text-cream backdrop:bg-transparent">
        <div className="flex min-h-full flex-col">
          <div className="wrap flex h-16 items-center justify-between">
            <Brand />
            <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="-mr-2.5 flex size-11 items-center justify-center"><X className="size-6" /></button>
          </div>
          <nav aria-label="Menu" className="wrap mt-4 flex flex-col">
            {[{ href: "/report", label: "Report a flood" }, ...NAV, { href: "/login", label: "Staff sign in" }].map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="display border-b border-cream/15 py-4 text-3xl">{n.label}</Link>
            ))}
          </nav>
          <div className="wrap mt-auto pt-8 pb-8">
            <p className="text-base text-cream-dim">In danger now? Call</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {EMERGENCY.slice(0, 3).map((e) => (
                <a key={e.tel} href={`tel:${e.tel}`} aria-label={`${e.name}, ${e.number}`} className="flex min-h-13 items-center justify-center gap-2 rounded-md border border-cream/40 text-lg font-semibold"><Phone className="size-4" aria-hidden />{e.number}</a>
              ))}
            </div>
          </div>
        </div>
      </dialog>
    </header>
  );
}
