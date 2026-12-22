/** Horizontal bars in plain HTML. Every value comes straight from pilot_metrics, and each is printed beside its bar. */
interface Datum { label: string; value: number }

function Bars({ title, data, max, target, unit = "" }: { title: string; data: Datum[]; max: number; target?: number; unit?: string }) {
  return (
    <figure>
      <figcaption>
        <span className="block text-lg font-semibold">{title}</span>
        <span className="block min-h-6 text-[0.95rem] text-foreground/75">{target !== undefined && `Dashed line: target of ${target}${unit}`}</span>
      </figcaption>
      {data.length === 0 && <p className="mt-4 text-foreground/75">No data yet.</p>}
      <dl className="mt-4 space-y-4">
        {data.map((d) => (
          <div key={d.label}>
            <div className="flex justify-between gap-4 text-base"><dt>{d.label}</dt><dd className="font-semibold tabular-nums">{d.value.toLocaleString("en-KE")}{unit}</dd></div>
            <div aria-hidden className="relative mt-1.5 h-3 bg-surface-muted">
              <div className="h-full rounded-r-[4px] bg-brand-600" style={{ width: `${Math.min(100, (d.value / max) * 100)}%` }} />
              {target !== undefined && <div className="absolute -inset-y-1.5 border-l-2 border-dashed border-foreground" style={{ left: `min(${(target / max) * 100}%, calc(100% - 2px))` }} />}
            </div>
          </div>
        ))}
      </dl>
    </figure>
  );
}

export function TargetBarChart({ title, target, data }: { title: string; target: number; data: Datum[] }) {
  return <Bars title={title} data={data} max={100} target={target} unit="%" />;
}

export function ComparisonBarChart({ title, data }: { title: string; data: Datum[] }) {
  return <Bars title={title} data={data} max={Math.max(1, ...data.map((d) => d.value))} />;
}
