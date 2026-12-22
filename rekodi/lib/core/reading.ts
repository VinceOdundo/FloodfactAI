import { numbers, squash } from "./text";

/** What the official record says about a claim, worked out by AI. It is never a published verdict. */
export const FINDINGS = ["supported", "contradicted", "partly", "unsettled"] as const;
export type Finding = (typeof FINDINGS)[number];
export type Both = { en: string; sw: string };

export interface ReadingSource {
  id: string;
  title: string;
  url: string;
  page: number | null;
  documentId: string | null;
  speaker: string | null;
  date: string | null;
  proves: string;     // what this source can and cannot establish
  official: boolean;
  text: string;       // what the model was shown
  full: string;       // where a quote must appear, word for word
}

export interface Draft {
  kind: "fact" | "opinion" | "prediction";
  accuses: boolean;
  finding: Finding;
  answer: Both;
  context: Both;
  missing: Both;
  quotes: Array<{ source: string; quote: string }>;
}

export type Evidence = Pick<ReadingSource, "title" | "url" | "page" | "documentId" | "speaker" | "date" | "official"> & { quote: string };
export type Reading = Omit<Draft, "quotes" | "accuses"> & { evidence: Evidence[] };

/** Only a court or the law reports can establish that a named person did wrong. */
const COURTS = /(^|\.)(kenyalaw\.org|judiciary\.go\.ke)$/;

/**
 * Checks a draft against its sources without any AI. Problems are written for the
 * model, which gets one chance to fix them.
 */
export function settle(claim: string, draft: Draft, sources: ReadingSource[]): { reading: Reading; problems: string[] } {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const problems: string[] = [];
  const evidence: Evidence[] = [];
  for (const q of draft.quotes) {
    const s = byId.get(q.source);
    const quote = squash(q.quote).replace(/^["“]|["”]$/g, "");
    if (!s) problems.push(`There is no source ${q.source}.`);
    else if (quote.length < 12 || !squash(s.full).includes(quote)) problems.push(`This is not word for word in ${q.source}: "${quote.slice(0, 160)}"`);
    else if (!evidence.some((e) => e.quote === quote)) {
      evidence.push({ quote, title: s.title, url: s.url, page: s.page, documentId: s.documentId, speaker: s.speaker, date: s.date, official: s.official });
    }
  }
  if (draft.finding !== "unsettled" && !evidence.some((e) => e.official)) problems.push(`"${draft.finding}" needs at least one exact quote from an official source. Otherwise the finding is "unsettled".`);
  if (draft.kind !== "fact" && draft.finding !== "unsettled") problems.push(`An ${draft.kind} cannot be supported or contradicted. The finding is "unsettled".`);
  if (draft.accuses && draft.finding === "supported" && !evidence.some((e) => URL.canParse(e.url) && COURTS.test(new URL(e.url).hostname))) {
    problems.push('The claim accuses someone of wrongdoing and no court ruling is quoted. The finding is "unsettled".');
  }

  // Every figure must come from the claim or a source, and both languages must give the same ones.
  const known = new Set([claim, ...sources.flatMap((s) => [s.full, s.title, s.date ?? "", s.page ? String(s.page) : ""])].flatMap(numbers));
  for (const part of ["answer", "context", "missing"] as const) {
    const strange = [...new Set([...numbers(draft[part].en), ...numbers(draft[part].sw)])].filter((n) => !known.has(n));
    if (strange.length) problems.push(`These figures in "${part}" are in no source: ${strange.join(", ")}. Copy figures as the source gives them.`);
  }
  if (!squash(draft.answer.en) || !squash(draft.answer.sw)) problems.push("The answer is empty in one language.");
  return {
    reading: { kind: draft.kind, finding: draft.finding, answer: draft.answer, context: draft.context, missing: draft.missing, evidence: evidence.slice(0, 3) },
    problems,
  };
}
