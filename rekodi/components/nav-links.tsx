"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ links, light = false }: { links: Array<[href: string, label: string]>; light?: boolean }) {
  const path = usePathname();
  return links.map(([href, label]) => {
    const on = path === href || (href !== "/desk" && path.startsWith(`${href}/`));
    return (
      <Link key={href} href={href} aria-current={on ? "page" : undefined}
        className={`flex min-h-11 items-center whitespace-nowrap border-b-[3px] text-[0.95rem] font-medium ${on ? (light ? "border-[#ffe45c]" : "border-ink") : `border-transparent ${light ? "text-white/80 hover:text-white" : "text-soft hover:text-ink"}`}`}>
        {label}
      </Link>
    );
  });
}
