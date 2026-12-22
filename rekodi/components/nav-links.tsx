"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ links, className = "" }: { links: Array<[href: string, label: string]>; className?: string }) {
  const path = usePathname();
  return links.map(([href, label]) => {
    const on = path === href || (href !== "/desk" && path.startsWith(`${href}/`));
    return (
      <Link key={href} href={href} aria-current={on ? "page" : undefined}
        className={`flex min-h-11 items-center whitespace-nowrap border-b-2 text-[0.95rem] font-medium ${on ? "border-ink text-ink" : "border-transparent text-soft hover:text-ink"} ${className}`}>
        {label}
      </Link>
    );
  });
}
