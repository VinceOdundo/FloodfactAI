"use client";

import { useActionState, useState } from "react";
import { Home, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submitObservation } from "@/lib/actions/ambassador";
import { cn } from "@/lib/utils";

type Mode = "households" | "water";

const DEPTHS = [["Ankle", 15], ["Knee", 45], ["Waist", 90], ["Chest", 120]] as const;

export function QuickLogForm() {
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode) return <LogForm key={mode} mode={mode} onClose={() => setMode(null)} />;
  return (
    <div className="grid grid-cols-2 gap-3">
      <LogButton icon={Waves} label="Log water level" onClick={() => setMode("water")} />
      <LogButton icon={Home} label="Log households reached" onClick={() => setMode("households")} />
    </div>
  );
}

function LogButton({ icon: Icon, label, onClick }: { icon: typeof Home; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-32 flex-col justify-between rounded-md bg-brand-900 p-4 text-left text-lg leading-snug font-semibold text-cream active:bg-brand-950">
      <Icon aria-hidden className="size-7 text-[var(--water)]" />{label}
    </button>
  );
}

function LogForm({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const [value, setValue] = useState("");
  const [state, action, pending] = useActionState<{ error: string | null; ok: boolean }, FormData>(submitObservation, { error: null, ok: false });
  const water = mode === "water";

  if (state.ok) {
    return (
      <div role="status" className="border-l-[6px] border-safe bg-surface p-5">
        <p className="text-xl font-semibold">Logged. Thank you.</p>
        <Button variant="outline" className="mt-4" onClick={onClose}>Done</Button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5 bg-surface p-4">
      <input type="hidden" name="observationType" value={water ? "water_level" : "household_reached"} />
      {water && <DepthPicker cm={Number(value) || 0} onPick={(cm) => setValue(String(cm))} />}
      <div>
        <label htmlFor="measurement" className="block text-lg font-semibold">{water ? "Water level, in centimetres" : "How many households did you reach?"}</label>
        <input id="measurement" name="measurement" type="number" inputMode="numeric" min={0} required value={value} onChange={(e) => setValue(e.target.value)} className="field mt-2 text-xl" />
      </div>
      <div>
        <label htmlFor="notes" className="block text-lg font-semibold">Notes <span className="font-normal text-foreground/75">(optional)</span></label>
        <textarea id="notes" name="notes" rows={2} className="field mt-2" />
      </div>
      {state.error && <p role="alert" className="border-l-4 border-verified bg-verified-bg px-4 py-3 text-base">{state.error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={pending} className="flex-1">{pending ? "Saving…" : "Save"}</Button>
        <Button type="button" size="lg" variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

/** Nobody carries a ruler. Tap where the water comes to and it fills in the centimetres. */
function DepthPicker({ cm, onPick }: { cm: number; onPick: (cm: number) => void }) {
  const y = (v: number) => 176 - Math.min(170, v);
  return (
    <fieldset>
      <legend className="text-lg font-semibold">How high does it come on an adult?</legend>
      <p className="text-base text-foreground/75">Heights are rough. Judge from the side and do not step in.</p>
      <div className="mt-3 grid grid-cols-[7rem_1fr] gap-4">
        <svg viewBox="0 0 112 180" aria-hidden className="h-56 w-full bg-surface-muted">
          <g fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" className="text-foreground/70">
            <circle cx="56" cy="22" r="6" strokeWidth="12" />
            <path d="M56 50V92M56 92L47 168M56 92L65 168M56 50L38 84M56 50L74 84" />
          </g>
          <rect x="0" width="112" y={y(cm)} height={180 - y(cm)} fill="#0f766e" opacity=".72" style={{ transition: "y .35s, height .35s" }} />
        </svg>
        <div className="grid content-stretch gap-2">
          {[...DEPTHS].reverse().map(([name, depth]) => (
            <button key={name} type="button" aria-pressed={cm === depth} onClick={() => onPick(depth)}
              className={cn("flex min-h-11 items-center justify-between rounded-md border gap-2 px-4 text-base font-semibold whitespace-nowrap", cm === depth ? "border-brand-900 bg-brand-900 text-cream" : "border-foreground/35")}>
              {name}<span className="font-normal">{depth} cm</span>
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
