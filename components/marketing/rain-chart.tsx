"use client";

import { useEffect, useRef, useState } from "react";
import type { Rain } from "@/lib/data/rain";

const H = 250, BASE = 206, TOP = 18;
const clock = (t: string) => t.slice(11, 16);
const dayName = (t: string) => new Date(`${t.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Hourly rain, measured and forecast, on one scale. Hover, tap or use the arrow keys to read any hour. */
export function RainChart({ rain }: { rain: Rain }) {
  const [at, setAt] = useState<number | null>(null);
  const [W, setW] = useState(960);
  const svg = useRef<SVGSVGElement>(null);
  const { hours, current } = rain;

  // One unit is one pixel, so labels stay readable on a phone.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const size = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    size.observe(el);
    return () => size.disconnect();
  }, []);

  const step = W / hours.length;
  const max = Math.max(4, Math.ceil(Math.max(...hours.map((h) => h.mm))));
  const y = (mm: number) => BASE - (mm / max) * (BASE - TOP);
  const pick = at === null ? null : hours[at];
  const move = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect();
    setAt(Math.max(0, Math.min(hours.length - 1, Math.floor(((clientX - r.left) / r.width) * hours.length))));
  };

  return (
    <figure>
      <figcaption className="flex min-h-14 flex-wrap items-end justify-between gap-x-8 gap-y-2 text-base">
        <span className="flex flex-wrap gap-x-6 gap-y-1">
          <span className="flex items-center gap-2"><i aria-hidden className="size-3 bg-brand-600" />Last 48 hours</span>
          <span className="flex items-center gap-2"><i aria-hidden className="size-3 border-2 border-brand-600 bg-brand-100" />Forecast, next 72 hours</span>
        </span>
        <span aria-live="polite" className="tabular-nums">
          {pick
            ? <><strong>{pick.mm.toFixed(1)} mm</strong> in the hour to {clock(pick.time)}, {dayName(pick.time)}{at! > current && pick.chance !== null && ` (${pick.chance}% chance of rain)`}</>
            : <span className="text-foreground/70">Millimetres of rain each hour</span>}
        </span>
      </figcaption>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="mt-3 h-[250px] w-full touch-pan-y text-foreground" role="slider" tabIndex={0}
        aria-label="Rain by hour" aria-valuemin={0} aria-valuemax={hours.length - 1} aria-valuenow={at ?? current}
        aria-valuetext={`${hours[at ?? current].mm} millimetres in the hour to ${clock(hours[at ?? current].time)}, ${dayName(hours[at ?? current].time)}`}
        onPointerMove={(e) => move(e.clientX, e.currentTarget)} onPointerDown={(e) => move(e.clientX, e.currentTarget)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          setAt((v) => Math.max(0, Math.min(hours.length - 1, (v ?? current) + d)));
        }}>
        {[max / 2, max].map((v) => (
          <g key={v}>
            <line x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="currentColor" opacity={0.14} />
            <text x={0} y={y(v) - 5} fontSize={14} fill="currentColor" opacity={0.75}>{v} mm</text>
          </g>
        ))}
        {hours.map((h, i) => h.time.endsWith("T00:00") && (
          <g key={h.time} opacity={0.75}>
            <line x1={i * step} x2={i * step} y1={BASE} y2={BASE + 8} stroke="currentColor" />
            {i + 18 < hours.length && <text x={i * step + 5} y={BASE + 24} fontSize={14} fill="currentColor">{W < 700 ? dayName(h.time).slice(0, 7).replace(/ $/, "") : dayName(h.time)}</text>}
          </g>
        ))}
        {hours.map((h, i) => h.mm > 0 && (
          <rect key={h.time} x={i * step + (step > 5 ? 1 : 0.4)} width={step - (step > 5 ? 2 : 0.8)} y={Math.min(y(h.mm), BASE - 2)} height={Math.max(2, BASE - y(h.mm))} rx={1.5}
            fill={i <= current ? "var(--brand-600)" : "var(--brand-100)"} stroke={i <= current ? "none" : "var(--brand-600)"} strokeWidth={1.25} />
        ))}
        <line x1={0} x2={W} y1={BASE} y2={BASE} stroke="currentColor" opacity={0.5} />
        <line x1={(current + 1) * step} x2={(current + 1) * step} y1={TOP - 12} y2={BASE} stroke="currentColor" strokeWidth={1.5} />
        <text x={(current + 1) * step + 7} y={TOP + 2} fontSize={14} fontWeight={600} fill="currentColor">Now</text>
        {at !== null && <rect x={at * step} width={step} y={TOP} height={BASE - TOP} fill="currentColor" opacity={0.12} />}
      </svg>
    </figure>
  );
}
