"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Search, Square, Volume2 } from "lucide-react";
import { ClassificationBadge } from "@/components/classification-badge";
import { WhatsAppLogo } from "@/components/brand/whatsapp-logo";
import type { PublicAlert } from "@/lib/data/queries/public";
import { cn } from "@/lib/utils";

type Lang = "en" | "sw";
const KINDS = [["all", "All"], ["verified_warning", "Warnings"], ["elevated_risk", "Elevated risk"]] as const;
const never = () => () => {};

function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} hr ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" });
}

/** The verdict and place are already in the heading, so drop the capitals that repeat them in the text. */
const body = (text: string) => text.replace(/^[A-Z\s]+—\s*/, "").replace(/\s*(Verified by|Imethibitishwa na) FloodFact AI\.?$/, "");

export function AlertsFeed({ alerts, wards, sample, started }: { alerts: PublicAlert[]; wards: string[]; sample: boolean; started: boolean }) {
  const [ward, setWard] = useState("all");
  const [kind, setKind] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const q = query.trim().toLowerCase();
  const shown = alerts.filter((a) =>
    (ward === "all" || a.pilotAreaName === ward) &&
    (kind === "all" || a.classification === kind) &&
    (!q || [a.messageEn, a.messageSw, a.landmark, a.pilotAreaName].some((t) => t?.toLowerCase().includes(q))));

  if (!started) {
    return (
      <div className="border-t border-foreground/25 py-10">
        <p className="text-2xl font-semibold">Warnings have not started yet.</p>
        <p className="mt-3 max-w-lg text-lg leading-relaxed text-foreground/80">Nobody is checking reports or sending alerts from here. Do not read an empty page as a sign that it is safe. If you see water rising, move first, then call 999 or 112.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="space-y-4 border-b border-foreground/25 pb-5">
        <div className="flex flex-wrap items-end gap-4">
          <label className="min-w-56 flex-1">
            <span className="sr-only">Search alerts</span>
            <span className="relative block">
              <Search aria-hidden className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-foreground/60" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a road or landmark" className="field pl-11" />
            </span>
          </label>
          <Segments label="Language" value={lang} options={[["en", "English"], ["sw", "Kiswahili"]]} onChange={(v) => setLang(v as Lang)} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <Segments label="Kind" value={kind} options={KINDS} onChange={setKind} />
          <Segments label="Ward" value={ward} options={[["all", "Both wards"], ...wards.map((w) => [w, w.replace("Mukuru ", "").replace(/^k/, "K")] as const)]} onChange={setWard} />
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="py-14">
          <p className="text-xl font-semibold">{alerts.length ? "No alerts match." : "No alerts right now."}</p>
          <p className="mt-2 max-w-md text-foreground/75">No alert does not mean no risk. If you see water rising, move first and report after.</p>
        </div>
      ) : (
        <ol>{shown.map((a) => <Alert key={a.id} alert={a} lang={lang} sample={sample} />)}</ol>
      )}
    </div>
  );
}

function Alert({ alert, lang, sample }: { alert: PublicAlert; lang: Lang; sample: boolean }) {
  const [copied, setCopied] = useState(false);
  const [reading, setReading] = useState(false);
  const canRead = useSyncExternalStore(never, () => "speechSynthesis" in window, () => false);
  const text = body(lang === "sw" && alert.messageSw ? alert.messageSw : alert.messageEn);
  const place = alert.landmark ?? alert.pilotAreaName ?? "Mukuru";
  const share = () => `${sample ? "SAMPLE, NOT A REAL ALERT\n" : ""}${lang === "sw" && alert.messageSw ? alert.messageSw : alert.messageEn}\n${location.origin}/alerts`;

  const read = () => {
    speechSynthesis.cancel();
    if (reading) return setReading(false);
    const say = new SpeechSynthesisUtterance(text);
    say.lang = lang === "sw" ? "sw-KE" : "en-KE";
    say.onend = say.onerror = () => setReading(false);
    setReading(true);
    speechSynthesis.speak(say);
  };

  const proof = [
    alert.rainfallMmPerHour != null && ["Rain", `${alert.rainfallMmPerHour} mm an hour`],
    alert.riverLevelStatus && ["Water", alert.riverLevelStatus],
    alert.ambassadorCount != null && ["Ambassadors who checked", String(alert.ambassadorCount)],
    alert.verificationSpeedSeconds != null && ["Time to verdict", `${alert.verificationSpeedSeconds} seconds`],
  ].filter(Boolean) as string[][];

  return (
    <li className="border-b border-foreground/25 py-8">
      <article>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <ClassificationBadge classification={alert.classification} />
          <time dateTime={alert.createdAt} suppressHydrationWarning className="text-base text-foreground/75">{sample ? "Sample" : ago(alert.createdAt)}</time>
        </div>
        <h2 className="mt-3 text-2xl leading-tight font-semibold sm:text-3xl">{place}</h2>
        {alert.landmark && alert.pilotAreaName && <p className="mt-1 text-base text-foreground/75">{alert.pilotAreaName}</p>}
        <p lang={lang} className="mt-4 max-w-2xl text-lg leading-relaxed">{text}</p>
        {proof.length > 0 && (
          <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3">
            {proof.map(([k, v]) => <div key={k}><dt className="text-sm text-foreground/75">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
          </dl>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Tool onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(share())}`, "_blank", "noopener")}><WhatsAppLogo className="size-4.5" />Share</Tool>
          <Tool onClick={() => navigator.clipboard.writeText(share()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>
            {copied ? <Check className="size-4.5" /> : <Copy className="size-4.5" />}{copied ? "Copied" : "Copy text"}
          </Tool>
          {canRead && <Tool onClick={read}>{reading ? <Square className="size-4.5" /> : <Volume2 className="size-4.5" />}{reading ? "Stop" : "Read aloud"}</Tool>}
        </div>
      </article>
    </li>
  );
}

function Tool({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-foreground/30 px-3.5 text-[0.95rem] font-medium hover:border-foreground">{children}</button>;
}

function Segments({ label, value, options, onChange }: { label: string; value: string; options: ReadonlyArray<readonly [string, string]>; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-md border border-foreground/30">
      {options.map(([v, text], i) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
          className={cn("min-h-11 px-3 text-[0.95rem] font-medium first:rounded-l-[5px] last:rounded-r-[5px] sm:px-4", i > 0 && "border-l border-foreground/30", v === value ? "bg-brand-700 text-cream" : "bg-surface hover:bg-surface-muted")}>
          {text}
        </button>
      ))}
    </div>
  );
}
