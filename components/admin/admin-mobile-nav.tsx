"use client";

import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { Brand } from "@/components/brand/logo";
import { SidebarNav } from "./sidebar-nav";

export function AdminMobileNav({ open }: { open: number }) {
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Open menu" onClick={() => menu.current?.showModal()} className="-mr-2.5 flex size-11 items-center justify-center"><Menu className="size-6" /></button>
      <dialog ref={menu} aria-label="Menu" className="on-dark m-0 ml-auto h-dvh max-h-none w-72 max-w-[85vw] bg-brand-950 p-4 text-cream backdrop:bg-black/60" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="mb-5 flex items-center justify-between pl-1">
          <Brand suffix="Ops" />
          <button type="button" aria-label="Close menu" onClick={close} className="flex size-11 items-center justify-center"><X className="size-6" /></button>
        </div>
        <SidebarNav open={open} onNavigate={close} />
      </dialog>
    </div>
  );
}
