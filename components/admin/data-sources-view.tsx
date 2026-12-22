"use client";

import { useState } from "react";
import Image from "next/image";
import { CheckCircle2, XCircle, AlertTriangle, HelpCircle, RefreshCw, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DataSourceHealthRow } from "@/lib/data/queries/admin";
import { cn } from "@/lib/utils";

const STATUS_ICON: Record<string, typeof CheckCircle2> = {
  ok: CheckCircle2,
  degraded: AlertTriangle,
  down: XCircle,
  unknown: HelpCircle,
  error: XCircle,
};

const LABELS: Record<string, string> = {
  open_meteo: "Open-Meteo, rain",
  arcgis_flood_risk: "Esri ArcGIS, flood-risk zones",
  river_level: "River gauge",
  llm_anthropic: "Claude, reads messages",
  embeddings_voyage: "Voyage AI, matches rumours",
  whatsapp: "WhatsApp Cloud API",
  sms_africastalking: "Africa's Talking SMS",
};

const SOURCE_LOGOS: Record<string, { src: string; alt: string }> = {
  open_meteo: { src: "/logos/open-meteo.png", alt: "Open-Meteo logo" },
  arcgis_flood_risk: { src: "/logos/esri.png", alt: "Esri ArcGIS logo" },
  sms_africastalking: { src: "/logos/africas-talking.png", alt: "Africa's Talking logo" },
  whatsapp: { src: "/logos/whatsapp.svg", alt: "WhatsApp logo" },
  llm_anthropic: { src: "/logos/anthropic-claude.svg", alt: "Anthropic Claude logo" },
  embeddings_voyage: { src: "/logos/voyage-ai.svg", alt: "Voyage AI logo" },
};

const STATUS_TONE: Record<string, string> = { ok: "text-safe", degraded: "text-elevated", down: "text-verified", error: "text-verified" };
const STATUS_WORD: Record<string, string> = { ok: "Answering", degraded: "Partial", down: "Down", error: "Down", unknown: "Not tested" };

export function DataSourcesView({ initialSources }: { initialSources: DataSourceHealthRow[] }) {
  const [sources, setSources] = useState(initialSources);
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);

  const handlePingAll = async () => {
    setChecking(true);
    setStatusMessage(null);
    setHasError(false);
    try {
      const res = await fetch("/api/ops/trigger?action=health-check", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.ok) {
        const results: Record<string, string> = data.results ?? {};
        const now = new Date().toISOString();

        // Update individual source statuses from the API response
        setSources((prev) =>
          prev.map((s) => {
            const probeResult = results[s.source];
            if (!probeResult) {
              // Source not probed in this run — keep existing state
              return s;
            }
            const newStatus: DataSourceHealthRow["status"] =
              probeResult === "ok" || probeResult === "degraded" || probeResult === "down"
                ? probeResult
                : probeResult === "error"
                ? "down"
                : "unknown";
            return {
              ...s,
              status: newStatus,
              lastSuccessAt: newStatus === "ok" ? now : s.lastSuccessAt,
            };
          })
        );

        const errorCount = Object.values(results).filter((v) => v === "error" || v === "down").length;
        if (errorCount > 0) {
          setStatusMessage(`${Object.keys(results).length} sources tested. ${errorCount} not answering.`);
          setHasError(true);
        } else {
          setStatusMessage(data.note ? `Done. ${data.note}` : `All ${Object.keys(results).length} sources tested. status updated.`);
        }
      } else {
        setStatusMessage("The test did not finish.");
        setHasError(true);
      }
    } catch {
      setStatusMessage("Could not reach the server.");
      setHasError(true);
    } finally {
      setChecking(false);
      setTimeout(() => {
        setStatusMessage(null);
        setHasError(false);
      }, 6000);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Button onClick={handlePingAll} disabled={checking}>
          <RefreshCw aria-hidden className={cn("size-4", checking && "animate-spin")} />{checking ? "Testing…" : "Test all sources"}
        </Button>
        <p role="status" className={cn("text-base", hasError ? "font-medium text-verified" : "text-foreground/80")}>{statusMessage}</p>
      </div>
      <ul className="border-t border-foreground/25">
        {sources.map((s) => {
          const Icon = STATUS_ICON[s.status] ?? HelpCircle;
          const logo = SOURCE_LOGOS[s.source];
          return (
            <li key={s.source} className="grid grid-cols-[3rem_1fr] items-center gap-x-4 gap-y-1 border-b border-border py-4 sm:grid-cols-[3rem_1fr_7rem_9rem]">
              <span className="flex size-12 items-center justify-center rounded-md bg-surface p-2">
                {logo ? <Image src={logo.src} alt="" width={32} height={32} unoptimized className="max-h-full w-auto object-contain" /> : <Activity aria-hidden className="size-5" />}
              </span>
              <div className="min-w-0">
                <p className="text-lg font-semibold">{LABELS[s.source] ?? s.source}</p>
                <p className={cn("text-[0.95rem] break-words", s.lastError ? "text-verified" : "text-foreground/75")}>{s.mode !== "live" ? "Using stand-in readings" : s.lastError ? shortError(s.lastError) : s.lastSuccessAt ? `Last answered at ${new Date(s.lastSuccessAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" })}` : "Has not answered yet"}</p>
              </div>
              <span className="col-start-2 text-foreground/80 sm:col-start-auto">{s.mode === "live" ? "Live" : "Sandbox"}</span>
              {s.mode === "live" ? (
                <span className={cn("col-start-2 flex items-center gap-1.5 font-semibold sm:col-start-auto", STATUS_TONE[s.status])}><Icon aria-hidden className="size-4.5" />{STATUS_WORD[s.status] ?? s.status}</span>
              ) : <span className="hidden sm:block" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Some providers return their error as JSON. Show the sentence inside it. */
function shortError(raw: string): string {
  let text = raw;
  try { text = JSON.parse(raw)?.error?.message ?? raw; } catch {}
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
}
