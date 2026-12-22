import "server-only";
import { env } from "@/lib/config/env";

export interface RainHour { time: string; mm: number; chance: number | null }
export interface Rain {
  /** Nairobi local time of the latest reading, "YYYY-MM-DDTHH:mm". */
  asOf: string;
  now: number;
  last24: number;
  next24: number;
  /** Index in `hours` of the current hour. */
  current: number;
  hours: RainHour[];
}

/**
 * Real rain over Mukuru from Open-Meteo: 48 hours back and 72 ahead, cached for 15 minutes.
 * Shown in demo mode too, because it is public data and not part of the demo.
 * Returns null when it cannot be fetched. It never returns a stand-in number.
 */
export async function getMukuruRain(): Promise<Rain | null> {
  const url = `${env.OPEN_METEO_BASE_URL}/v1/forecast?latitude=-1.3125&longitude=36.8755&current=precipitation&hourly=precipitation,precipitation_probability&past_hours=48&forecast_hours=72&timezone=Africa%2FNairobi`;
  try {
    const res = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const d = await res.json();
    const hours: RainHour[] = d.hourly.time.map((time: string, i: number) => ({
      time, mm: d.hourly.precipitation[i] ?? 0, chance: d.hourly.precipitation_probability?.[i] ?? null,
    }));
    const current = hours.findIndex((h) => h.time.slice(0, 13) === d.current.time.slice(0, 13));
    if (current < 0) return null;
    // An hourly value is the rain that fell in the hour before its timestamp.
    const sum = (a: number, b: number) => Math.round(hours.slice(Math.max(0, a), b).reduce((s, h) => s + h.mm, 0) * 10) / 10;
    return { asOf: d.current.time, now: d.current.precipitation, last24: sum(current - 23, current + 1), next24: sum(current + 1, current + 25), current, hours };
  } catch {
    return null;
  }
}
