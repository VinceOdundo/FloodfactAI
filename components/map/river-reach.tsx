"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Roof = number[]; // [distance in metres, x1, y1, x2, y2, …] with coordinates in half map units, nearest first

/** Pick a distance from the river and see which mapped buildings are inside it. */
export function RiverReach({ map, view, counts }: { map: ReactNode; view: [number, number, number, number]; counts: Record<string, number> }) {
  const [metres, setMetres] = useState(30);
  const [roofs, setRoofs] = useState<Roof[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  // The roof shapes are about 100 KB on the wire, so they load only when this section is near the screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      fetch("/geo/near-river.json").then((r) => (r.ok ? r.json() : null)).then(setRoofs).catch(() => {});
    }, { rootMargin: "400px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !roofs) return;
    const draw = () => {
      const scale = Math.min(2, devicePixelRatio);
      c.width = c.clientWidth * scale;
      c.height = c.clientHeight * scale;
      const g = c.getContext("2d");
      if (!g) return;
      const k = c.width / view[2];
      g.setTransform(k / 2, 0, 0, k / 2, -view[0] * k, -view[1] * k);
      g.fillStyle = "#c2410c";
      g.beginPath();
      for (const r of roofs) {
        if (r[0] > metres) break;
        g.moveTo(r[1], r[2]);
        for (let i = 3; i < r.length; i += 2) g.lineTo(r[i], r[i + 1]);
        g.closePath();
      }
      g.fill();
    };
    const frame = requestAnimationFrame(draw);
    const size = new ResizeObserver(draw);
    size.observe(c);
    return () => { cancelAnimationFrame(frame); size.disconnect(); };
  }, [roofs, metres, view]);

  const count = useMemo(() => {
    if (!roofs) return counts[String(metres)] ?? null;
    let n = 0;
    while (n < roofs.length && roofs[n][0] <= metres) n++;
    return n;
  }, [roofs, metres, counts]);

  return (
    <div ref={box} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
      <div className="contents lg:block lg:self-center">
        <p aria-live="polite" className="order-1">
          <span className="display block text-7xl leading-none tabular-nums sm:text-8xl">{count?.toLocaleString("en-KE") ?? "…"}</span>
          <span className="mt-4 block max-w-sm text-xl leading-snug">mapped buildings stand within {metres} metres of the Ngong River.</span>
        </p>
        <label className="order-3 block max-w-sm lg:mt-8">
          <span className="text-base font-medium">Distance from the river</span>
          <input type="range" className="slider mt-1" min={10} max={100} step={5} value={metres} aria-valuetext={`${metres} metres`}
            style={{ "--fill": `${((metres - 10) / 90) * 100}%` } as React.CSSProperties} onChange={(e) => setMetres(Number(e.target.value))} />
          <span className="flex justify-between text-sm text-foreground/70"><span>10 m</span><span>100 m</span></span>
        </label>
        <p className="order-4 max-w-sm text-base lg:mt-7 leading-relaxed text-foreground/75">
          Further away does not mean safe. Blocked drains and culverts flood homes that are nowhere near the river.
        </p>
      </div>
      <div className="order-2 -mx-5 overflow-hidden bg-surface-muted sm:mx-0">
        <div className="relative -ml-[45%] w-[190%] sm:ml-0 sm:w-full" style={{ aspectRatio: `${view[2]} / ${view[3]}` }}>
          <div className="absolute inset-0">{map}</div>
          <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />
        </div>
      </div>
    </div>
  );
}
