"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Database, FileText, LayoutDashboard, Map as MapIcon, TriangleAlert, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/escalations", label: "Needs a person", icon: TriangleAlert, count: true },
  { href: "/admin/reports", label: "Reports", icon: FileText },
  { href: "/admin/map", label: "Map", icon: MapIcon },
  { href: "/admin/metrics", label: "Pilot results", icon: BarChart3 },
  { href: "/admin/ambassadors", label: "Ambassadors", icon: Users },
  { href: "/admin/sources", label: "Data sources", icon: Database },
];

export function SidebarNav({ open, onNavigate }: { open: number; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Staff" className="space-y-0.5">
      {NAV.map(({ href, label, icon: Icon, count }) => {
        const on = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} onClick={onNavigate} aria-current={on ? "page" : undefined}
            className={cn("flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.95rem] font-medium", on ? "bg-cream text-brand-950" : "text-cream-dim hover:bg-cream/10 hover:text-cream")}>
            <Icon aria-hidden className="size-4.5 shrink-0" />
            {label}
            {count && open > 0 && <span className={cn("ml-auto rounded px-1.5 text-sm font-semibold tabular-nums", on ? "bg-verified text-white" : "bg-[#f3d27a] text-brand-950")}>{open}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
