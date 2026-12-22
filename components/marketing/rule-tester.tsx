"use client";

import { useState } from "react";
import { scoreReport } from "@/lib/core/risk-engine";
import type { EvidenceItem } from "@/lib/core/types";
import { cn } from "@/lib/utils";

interface Case { rain: number | null; zone: boolean | null; reports: number; person: boolean | null; rumour: number | null }

const START: Array<{ name: string; is: Case }> = [
  { name: "A real flood", is: { rain: 27, zone: true, reports: 3, person: null, rumour: null } },
  { name: "An old rumour on a dry day", is: { rain: 0, zone: true, reports: 0, person: false, rumour: 0.92 } },
  { name: "Everyone is forwarding it", is: { rain: null, zone: null, reports: 9, person: null, rumour: null } },
];

const VERDICT = {
  verified_warning: { title: "Verified warning", text: "Go out as a flood warning.", tone: "text-verified" },
  elevated_risk: { title: "Elevated risk", text: "Tell people to watch and get ready.", tone: "text-elevated" },
  false_information: { title: "False information", text: "Send a correction to whoever asked.", tone: "text-false-info" },
};

function evidence(c: Case): EvidenceItem[] {
  const out: EvidenceItem[] = [
    { source: "open_meteo", quality: c.rain === null ? "unavailable" : "ok", mm3h: c.rain },
    { source: "arcgis_flood_risk", quality: c.zone === null ? "unavailable" : "ok", inRiskZone: c.zone, riskLevel: null },
    { source: "corroboration", quality: "ok", recentReportCount: c.reports },
    { source: "ambassador_ground_truth", quality: c.person === null ? "unavailable" : "ok", waterLevelCm: null, visuallyConfirmed: c.person },
  ];
  if (c.rumour !== null) out.push({ source: "rumor_pattern_similarity", quality: "ok", maxSimilarity: c.rumour, matchedPatternCategory: null });
  return out;
}

/** Runs the shipped decision rules (lib/core/risk-engine.ts) in the browser on whatever evidence the visitor sets. */
export function RuleTester() {
  const [c, setCase] = useState<Case>(START[2].is);
  const set = (part: Partial<Case>) => setCase((v) => ({ ...v, ...part }));
  const result = scoreReport({ hazardType: c.rumour !== null && c.rumour > 0.5 ? "rumor" : "flood", evidence: evidence(c) });
  const verdict = VERDICT[result.classification];
  const human = result.insufficientEvidence || result.conflictingEvidence;

  return (
    <div className="grid border-y border-foreground/25 lg:grid-cols-[1.1fr_1fr]">
      <div className="space-y-7 py-8 lg:border-r lg:border-foreground/25 lg:pr-12">
        <div>
          <p className="text-base font-medium">Start from</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {START.map((s) => {
              const on = JSON.stringify(s.is) === JSON.stringify(c);
              return (
                <button key={s.name} type="button" aria-pressed={on} onClick={() => setCase(s.is)}
                  className={cn("min-h-11 rounded-md border px-3.5 text-[0.95rem] font-medium", on ? "border-brand-700 bg-brand-700 text-cream" : "border-foreground/30 hover:border-foreground")}>
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>
        <Slider label="Rain in the last 3 hours" value={c.rain ?? 0} max={45} text={c.rain === null ? "No reading" : `${c.rain} mm`} onChange={(rain) => set({ rain })} />
        <Slider label="Other people reporting it nearby" value={c.reports} max={12} text={String(c.reports)} onChange={(reports) => set({ reports })} />
        <Choice label="On mapped flood-risk ground?" value={c.zone} options={[[true, "Yes"], [false, "No"], [null, "Not known"]]} onChange={(zone) => set({ zone })} />
        <Choice label="Has a youth ambassador gone to look?" value={c.person} options={[[true, "Yes, there is water"], [false, "Yes, it is dry"], [null, "Not yet"]]} onChange={(person) => set({ person })} />
        <Choice label="Does it match a known false message?" value={c.rumour} options={[[null, "No"], [0.6, "Partly"], [0.92, "Closely"]]} onChange={(rumour) => set({ rumour })} />
      </div>
      <div className="border-t border-foreground/25 py-8 lg:border-t-0 lg:pl-12">
        <div aria-live="polite">
          <p className="text-base font-medium">The rules decide</p>
          <p className={cn("display mt-2 text-5xl leading-[1.02] sm:text-6xl", verdict.tone)}>{verdict.title}</p>
          <p className="mt-4 text-xl leading-snug">{human ? "Not sure enough to answer alone. A person looks before any verdict goes out." : verdict.text}</p>
        </div>
        <p className="mt-8 text-base font-medium">Because</p>
        <ul className="mt-2 divide-y divide-border border-y border-border text-base leading-relaxed">
          {result.rationale.map((r) => <li key={r} className="py-2.5">{r}</li>)}
        </ul>
      </div>
    </div>
  );
}

function Slider({ label, value, max, text, onChange }: { label: string; value: number; max: number; text: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="flex justify-between gap-4 text-base font-medium"><span>{label}</span><span className="tabular-nums">{text}</span></span>
      <input type="range" className="slider" min={0} max={max} value={value} aria-valuetext={text}
        style={{ "--fill": `${(value / max) * 100}%` } as React.CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Choice<T extends boolean | number | null>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="text-base font-medium">{label}</legend>
      <div className="mt-2.5 grid grid-cols-3 overflow-hidden rounded-md border border-foreground/30">
        {options.map(([v, text], i) => (
          <button key={text} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
            className={cn("min-h-11 px-2 py-2 text-[0.95rem] leading-tight font-medium", i > 0 && "border-l border-foreground/30", v === value ? "bg-brand-700 text-cream" : "bg-surface hover:bg-surface-muted")}>
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
