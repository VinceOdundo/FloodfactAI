"use client";
import { ArrowUp, Paperclip, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Button, Reply } from "@/lib/core/replies";

interface Bubble { who: "me" | "rekodi"; text: string; buttons?: Button[]; file?: { url: string; type: string; name: string } }

/** The same conversation people have on WhatsApp, answered by the same engine. */
export function Chat({ examples, tall = false }: { examples: string[]; tall?: boolean }) {
  const [log, setLog] = useState<Bubble[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Bring the newest question to the top, so an answer is read from its first line. Only the panel scrolls, never the page.
    const asked = panel.current?.querySelectorAll<HTMLElement>("[data-mine]");
    const last = asked?.[asked.length - 1];
    if (panel.current && last) panel.current.scrollTop = last.offsetTop - panel.current.offsetTop - 16;
  }, [log, busy]);

  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => { clearTimeout(timer); setSlow(false); };
  }, [busy]);

  async function send(message: { text?: string; button?: Button; file?: File | null }) {
    if (busy) return;
    const form = new FormData();
    if (message.button) form.set("button", message.button.id);
    if (message.text) form.set("text", message.text);
    if (message.file) form.set("file", message.file);
    setLog((l) => [...l, {
      who: "me",
      text: message.button?.title ?? message.text ?? "",
      file: message.file ? { url: URL.createObjectURL(message.file), type: message.file.type, name: message.file.name } : undefined,
    }]);
    setText("");
    setFile(null);
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", body: form });
      const data = (await res.json().catch(() => ({}))) as { replies?: Reply[]; error?: string };
      if (res.status === 413) throw new Error(data.error ?? "That file is too big. Send a shorter clip or a screenshot."); // the host may refuse it before our code runs
      if (!res.ok || !data.replies) throw new Error(data.error);
      setLog((l) => [...l, ...data.replies!.map((r) => ({ who: "rekodi" as const, text: r.text, buttons: r.buttons }))]);
    } catch (err) {
      setError((err instanceof Error && err.message !== "Failed to fetch" && err.message) || "That did not go through. Check your connection and send it again.");
      if (message.text) setText(message.text);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Check a claim" className={`flex flex-col overflow-hidden rounded-lg border-2 border-ink bg-paper ${tall ? "h-[min(46rem,calc(100dvh-13rem))] min-h-[26rem]" : "h-[27rem]"}`}>
      <div ref={panel} className="grow space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
        {log.length === 0 && (
          <div className="flex h-full flex-col">
            <p className="text-2xl font-bold tracking-tight">What did you see or hear?</p>
            <p className="mt-1 text-soft">Paste the message, or add a screenshot, voice note or video.</p>
            <ul className="mt-5 space-y-2">
              {examples.map((e) => (
                <li key={e}><button type="button" onClick={() => send({ text: e })} className="min-h-11 rounded-md border border-line bg-paper px-3.5 py-2 text-left text-[0.95rem] hover:border-ink/60">{e}</button></li>
              ))}
            </ul>
          </div>
        )}
        {log.map((b, i) => (
          <div key={i} data-mine={b.who === "me" ? "" : undefined} className={b.who === "me" ? "flex justify-end" : ""}>
            <div className={`max-w-[92%] sm:max-w-[85%] ${b.who === "me" ? "rounded-lg bg-ink px-4 py-3 text-white" : ""}`}>
              {b.file && <Preview file={b.file} />}
              {b.text && <Formatted text={b.text} />}
              {b.buttons && i >= log.length - 3 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {b.buttons.map((x) => <button key={x.id} type="button" disabled={busy} onClick={() => send({ button: x })} className="btn-quiet">{x.title}</button>)}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && <p className="text-soft">{slow ? "Reading official sources and checking every quote. This can take a minute or two." : "Looking in the record…"}</p>}
        {error && <p role="alert" className="font-medium text-stop">{error}</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim() || file) void send({ text: text.trim(), file }); }} className="border-t-2 border-ink p-2.5">
        {file && (
          <p className="mb-2 flex items-center justify-between gap-3 rounded-md bg-wash pl-3 text-[0.95rem]">
            <span className="truncate">{file.name}</span>
            <button type="button" onClick={() => setFile(null)} aria-label="Remove file" className="grid size-11 shrink-0 place-items-center"><X className="size-5" /></button>
          </p>
        )}
        <div className="flex items-end gap-1.5">
          <input ref={picker} type="file" hidden accept="image/jpeg,image/png,image/webp,audio/*,video/mp4,video/webm,video/3gpp" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }} />
          <button type="button" aria-label="Add a picture, voice note or video" onClick={() => picker.current?.click()} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-wash"><Paperclip className="size-5" /></button>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={6000} aria-label="Your message" placeholder="Paste a claim"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
            className="max-h-32 min-h-11 grow resize-none px-1 py-2.5 [field-sizing:content] outline-none" />
          <button type="submit" disabled={busy || (!text.trim() && !file)} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-md bg-accent text-white hover:bg-accent-deep disabled:bg-line disabled:text-soft"><ArrowUp className="size-5" /></button>
        </div>
      </form>
    </section>
  );
}

function Preview({ file }: { file: NonNullable<Bubble["file"]> }) {
  // eslint-disable-next-line @next/next/no-img-element -- a local preview, never uploaded to an optimiser
  if (file.type.startsWith("image/")) return <img src={file.url} alt="The picture you sent" className="mb-1 max-h-56 rounded" />;
  if (file.type.startsWith("audio/")) return <audio src={file.url} controls className="mb-1 max-w-full" />;
  if (file.type.startsWith("video/")) return <video src={file.url} controls className="mb-1 max-h-56 rounded" />;
  return <p>{file.name}</p>;
}

/** WhatsApp's *bold* and _italic_, quotes set as the record, and links. Built as elements, so nothing is ever injected. */
function Formatted({ text }: { text: string }) {
  return text.split("\n\n").map((para, i) => (
    <p key={i} className={`whitespace-pre-line [overflow-wrap:anywhere] ${i ? "mt-3" : ""}`}>
      {para.split(/(\*[^*\n]+\*|_[^_\n]+_(?=\s|$)|https?:\/\/\S+|^"[\s\S]+"(?:\n|$))/).map((part, j) => {
        if (/^\*[^*\n]+\*$/.test(part)) return <strong key={j}>{part.slice(1, -1)}</strong>;
        if (/^_[^_\n]+_$/.test(part)) return <span key={j} className="text-soft">{part.slice(1, -1).replaceAll("*", "")}</span>;
        if (/^https?:\/\//.test(part)) return <a key={j} href={part} target="_blank" rel="noopener" className="link">{linkText(part)}</a>;
        if (/^".+"\n?$/s.test(part)) return <span key={j} className="my-1 block font-record text-lg leading-relaxed">“{part.trim().slice(1, -1)}”</span>;
        return part;
      })}
    </p>
  ));
}

function linkText(href: string): string {
  const url = URL.canParse(href) ? new URL(href) : null;
  if (url?.hash.startsWith("#page=")) return `Open page ${url.hash.slice(6)} on ${url.hostname}`;
  if (url && /^\/checks\//.test(url.pathname)) return "Read the full check";
  return href;
}
