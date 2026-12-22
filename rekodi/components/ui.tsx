import { CircleCheck, CircleHelp, CircleX, Clock, Scissors, Split } from "lucide-react";
import Link from "next/link";
import { cite, type RecordHit } from "@/lib/core/replies";
import { contentTerms, fold } from "@/lib/core/text";
import { pageLink, VERDICT, type Verdict } from "@/lib/core/verdicts";

const ICON = { true: CircleCheck, misleading: Split, false: CircleX, altered: Scissors, out_of_context: Clock, unproven: CircleHelp };

/** One neutral colour for every verdict: the word and icon carry the meaning, not red and green. */
export function VerdictLabel({ verdict, large = false }: { verdict: Verdict; large?: boolean }) {
  const Icon = ICON[verdict];
  return (
    <span className={`inline-flex items-center gap-2 font-bold ${large ? "text-2xl sm:text-3xl" : "text-[0.95rem]"}`}>
      <Icon aria-hidden className={large ? "size-7 sm:size-8" : "size-[1.15rem]"} strokeWidth={2.25} />
      {VERDICT[verdict].en}
    </span>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="pt-12 pb-10 sm:pt-20">
      <h1 className="display max-w-4xl text-[2.6rem] sm:text-6xl">{title}</h1>
      {children && <div className="mt-4 max-w-2xl text-lg leading-relaxed text-soft">{children}</div>}
    </header>
  );
}

/** Marks the searched words inside a quote. */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  const want = new Set(terms);
  return text.split(/(\s+)/).map((w, i) => (contentTerms(fold(w)).some((t) => want.has(t)) ? <mark key={i}>{w}</mark> : w));
}

export function Quote({ hit, terms = [], children }: { hit: RecordHit; terms?: string[]; children?: React.ReactNode }) {
  return (
    <figure className="border-t border-line py-6">
      <blockquote className="max-w-3xl font-record text-xl leading-relaxed">
        “<Highlight text={hit.quote} terms={terms} />”
      </blockquote>
      <figcaption className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.95rem] text-soft">
        <span className="basis-full sm:basis-auto">{cite("en", hit)}</span>
        <Link className="link" href={recordLink(hit.documentId, hit.page, hit.quote)}>See the page</Link>
        <a className="link" href={pageLink(hit.url, hit.page)} rel="noopener">Official PDF</a>
        {children}
      </figcaption>
    </figure>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="border-y border-line py-10">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-2 max-w-xl text-soft">{children}</div>}
    </div>
  );
}

/** Opens our copy at the page, with the quote marked on it. */
export const recordLink = (id: string, page: number | null, quote: string) =>
  `/record/${id}?page=${page ?? 1}&find=${encodeURIComponent(quote.slice(0, 600))}`;

export const day = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });
