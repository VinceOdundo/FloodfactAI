"use client";

import { useState } from "react";
import { Activity, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type Action = "escalation-sweep" | "health-check";

export function AdminQuickActions() {
  const [running, setRunning] = useState<Action | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);

  async function run(action: Action) {
    setRunning(action);
    setMessage(null);
    try {
      const res = await fetch(`/api/ops/trigger?action=${action}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      if (action === "escalation-sweep") {
        setMessage({ text: data.note ? `Done. ${data.note}` : `${data.openTotal} open, ${data.breachedTotal} waiting too long.`, bad: data.breachedTotal > 0 });
      } else {
        const results = Object.values(data.results ?? {});
        const down = results.filter((v) => v === "error" || v === "down" || v === "unavailable").length;
        setMessage({ text: `${results.length} sources checked, ${down ? `${down} not answering` : "all answering"}.${data.note ? ` ${data.note}` : ""}`, bad: down > 0 });
      }
    } catch {
      setMessage({ text: "That did not finish. Try again.", bad: true });
    } finally {
      setRunning(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="status" className={`empty:sr-only sm:mr-2 text-[0.95rem] ${message?.bad ? "font-medium text-verified" : "text-foreground/80"}`}>{message?.text}</p>
      <Button variant="outline" size="sm" className="min-h-11 bg-surface" disabled={running !== null} onClick={() => run("escalation-sweep")}>
        <RefreshCw aria-hidden className={`size-4 ${running === "escalation-sweep" ? "animate-spin" : ""}`} />Check waiting times
      </Button>
      <Button variant="outline" size="sm" className="min-h-11 bg-surface" disabled={running !== null} onClick={() => run("health-check")}>
        <Activity aria-hidden className="size-4" />Test data sources
      </Button>
    </div>
  );
}
