import { cn } from "@/lib/utils";

/** A drop whose lower half is the river line: the mark and the map say the same thing. */
export function Logomark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("shrink-0", className)} aria-hidden="true">
      <path d="M16 2c5.6 7.2 10 12.4 10 18a10 10 0 0 1-20 0C6 14.400 10.400 9.200 16 2Z" fill="#0f6f73" />
      <path d="M6.300 18.200c3.200-2.600 5.900-2.400 9.200-.200 3.600 2.400 6.700 2.300 10.100-.900.250 1 .400 1.950.400 2.900a10 10 0 0 1-20 0c0-.600.100-1.200.300-1.800Z" fill="#8fd3dc" />
    </svg>
  );
}

export function Brand({ className, suffix }: { className?: string; suffix?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight whitespace-nowrap", className)}>
      <Logomark className="size-7" />
      <span>FloodFact {suffix ?? "AI"}</span>
    </span>
  );
}
