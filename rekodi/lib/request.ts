import "server-only";
import { contactRef, safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";

/** A keyed hash of the caller's address: enough to count requests, useless for finding a person. */
export function callerKey(headers: Headers): string {
  const ip = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return contactRef("ip", ip).slice(0, 32);
}

export function isCron(req: Request): boolean {
  return !!env.CRON_SECRET && safeEqual(req.headers.get("authorization") ?? "", `Bearer ${env.CRON_SECRET}`);
}
