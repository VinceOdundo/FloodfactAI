import geo from "@/lib/geo/mukuru.json";
import { cn } from "@/lib/utils";

export const MAP = { width: geo.width, height: geo.height };
export const BUILDINGS = geo.buildings;
export const NEAR_RIVER = geo.nearRiver;

/**
 * Mukuru as mapped: every roof, the Ngong River, the railway and the ward lines.
 * `view` is an SVG viewBox in map units, so pages can show different parts of the same map.
 */
export function MukuruMap({
  view = `0 0 ${geo.width} ${geo.height}`, tone = "dark", animate = false, wards = false, wardFill, fit = "slice", className, label,
}: {
  view?: string; tone?: "dark" | "light"; animate?: boolean; wards?: boolean;
  wardFill?: Record<string, string>; fit?: "slice" | "meet"; className?: string;
  /** Leave out when the map is only a backdrop. */
  label?: string;
}) {
  const dark = tone === "dark";
  const line = dark ? "#cbd5cf" : "#0d2b27";
  return (
    <svg viewBox={view} preserveAspectRatio={`xMidYMid ${fit}`} className={cn("block size-full", className)} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <image href="/geo/roofs.webp" width={geo.width} height={geo.height} className={animate ? "roofs-in" : undefined}
        opacity={dark ? 0.5 : 0.38} style={dark ? undefined : { filter: "invert(1)" }} />
      <g fill="none" stroke={line} strokeLinejoin="round">
        <path d={geo.roads} strokeWidth={2.5} opacity={dark ? 0.2 : 0.25} />
        <path d={geo.rail} strokeWidth={2} strokeDasharray="7 5" opacity={0.4} />
      </g>
      {(wards || wardFill) && geo.wards.filter((w) => w.slug !== "viwandani").map((w) => (
        <path key={w.slug} d={w.path} fill={wardFill?.[w.slug] ?? "none"} fillOpacity={0.24}
          stroke={wardFill?.[w.slug] ?? line} strokeWidth={3} strokeOpacity={wardFill?.[w.slug] ? 1 : 0.6} strokeLinejoin="round" />
      ))}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" stroke={dark ? "#4fb0bd" : "#0f6f73"}>
        {geo.streams.map((d) => <path key={d.slice(0, 24)} d={d} strokeWidth={2} opacity={0.45} />)}
        {geo.river.map((d) => (
          <g key={d.slice(0, 24)}>
            <path d={d} pathLength={animate ? 1 : undefined} strokeWidth={7} className={animate ? "river-draw" : undefined} />
            {animate && <path d={d} stroke="#d5f3f6" strokeWidth={2} className="river-flow" />}
          </g>
        ))}
      </g>
    </svg>
  );
}

export function MapCredit({ className }: { className?: string }) {
  return (
    <p className={cn("text-2xs", className)}>
      Map data ©{" "}
      <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" rel="noopener">OpenStreetMap contributors</a>
    </p>
  );
}
