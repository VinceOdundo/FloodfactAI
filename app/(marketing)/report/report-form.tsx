"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

type Status = "idle" | "submitting" | "done" | "error";

export function ReportForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setErrorMessage(null);

    // Captured before the first `await`: React's SyntheticEvent does not
    // guarantee `currentTarget` stays non-null across an async boundary.
    const formEl = event.currentTarget;
    const formData = new FormData(formEl);
    const rawText = String(formData.get("rawText") ?? "").trim();
    const claimedLocationText = String(formData.get("claimedLocationText") ?? "").trim();
    const phoneE164 = String(formData.get("phoneE164") ?? "").trim();

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText,
          claimedLocationText: claimedLocationText || undefined,
          phoneE164: phoneE164 || undefined,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Something went wrong. Please try again.");
      }
      setStatus("done");
      formEl.reset();
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <div role="status" className="border-y border-foreground/25 py-8">
        <p className="display text-4xl">Report received.</p>
        <p className="mt-3 max-w-lg text-lg leading-relaxed text-foreground/80">
          It is being checked against rain, risk maps and past floods now. If you gave a phone number, the answer goes there.
        </p>
        <Button className="mt-6" variant="outline" onClick={() => setStatus("idle")}>Send another report</Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label htmlFor="rawText" className="block text-lg font-semibold">What are you seeing or hearing?</label>
        <textarea id="rawText" name="rawText" required minLength={3} maxLength={2000} rows={5} className="field mt-2 text-lg"
          placeholder="Water is rising fast near the railway crossing on Kanini Road" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="claimedLocationText" className="block text-lg font-semibold">Where?</label>
          <p id="where-hint" className="text-base text-foreground/75">A road, landmark or area</p>
          <input id="claimedLocationText" name="claimedLocationText" maxLength={200} aria-describedby="where-hint" className="field mt-2" />
        </div>
        <div>
          <label htmlFor="phoneE164" className="block text-lg font-semibold">Phone number</label>
          <p id="phone-hint" className="text-base text-foreground/75">Optional, to get the answer</p>
          <input id="phoneE164" name="phoneE164" type="tel" autoComplete="tel" placeholder="+254" aria-describedby="phone-hint" className="field mt-2" />
        </div>
      </div>
      {status === "error" && <p role="alert" className="border-l-4 border-verified bg-verified-bg px-4 py-3 text-base">{errorMessage}</p>}
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={status === "submitting"}>
        {status === "submitting" ? "Sending…" : "Submit report"}
      </Button>
    </form>
  );
}
