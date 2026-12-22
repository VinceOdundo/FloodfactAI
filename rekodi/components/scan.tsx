import type { Box } from "@/lib/core/locate";

/**
 * The official page as printed, with the quoted words under a yellow marker.
 * `crop` shows only the part of the page around the marked words.
 */
export function PageScan({ src, ratio, boxes, alt, crop = false, eager = false }: { src: string; ratio: number; boxes: Box[]; alt: string; crop?: boolean; eager?: boolean }) {
  const top = boxes.length ? Math.max(0, boxes[0]!.top - 5) : 0;
  const bottom = boxes.length ? Math.min(100, boxes.at(-1)!.top + boxes.at(-1)!.height + 4) : 100;
  const cut = crop && boxes.length > 0;
  return (
    <div className="relative overflow-hidden border border-ink/25 bg-white" style={{ aspectRatio: cut ? `${ratio * 100} / ${bottom - top}` : ratio }}>
      <div className="absolute inset-x-0" style={{ aspectRatio: ratio, top: cut ? `${(-top / (bottom - top)) * 100}%` : 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already sized and compressed by our own route */}
        <img src={src} alt={alt} className="size-full" loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} />
        {boxes.map((b, i) => (
          <span key={i} aria-hidden className="marker absolute bg-[#ffe45c] mix-blend-multiply" style={{ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%`, animationDelay: `${0.5 + i * 0.32}s` }} />
        ))}
      </div>
    </div>
  );
}
