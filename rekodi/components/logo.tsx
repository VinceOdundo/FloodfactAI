import Link from "next/link";

export function Logo({ href = "/", suffix }: { href?: string; suffix?: string }) {
  return (
    <Link href={href} className="flex min-h-11 items-center gap-2.5 text-xl font-bold tracking-tight">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="6" fill="#14171c" />
        <path d="M8 9h16M8 23h10" stroke="#fff" strokeOpacity=".55" strokeWidth="3" />
        <path d="M8 16h16" stroke="#ffd84a" strokeWidth="5" />
      </svg>
      Rekodi{suffix && <span className="font-medium text-soft">{suffix}</span>}
    </Link>
  );
}
