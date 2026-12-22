/** Small, deterministic text helpers for English and Kiswahili. */

const STOP = new Set(
  (
    "not no never a an the of to in on at for from by with and or but if as is are was were be been being has have had do does did " +
    "will would can could should may might this that these those it its he she they them his her their we our you your i " +
    "my me us who whom which what when where why how there here than then so just also about into over after before " +
    "said says say please share forwarded breaking news true fake kenya kenyan kenyans really check " +
    "ya wa na la za kwa ni katika kuwa hii hiyo huo huyu hao hizi hizo yake wake lake zake yao wao kama au lakini " +
    "ambao ambaye ambayo sana tu pia bado kwamba kuhusu hapa huko ndio je kweli habari alisema amesema"
  ).split(" ")
);

const NEGATIONS = /\b(not|no|never|without|denied|denies|didn't|doesn't|isn't|wasn't|won't|cannot|can't|hasn't|haven't|si|sio|siyo|hapana|kamwe|bila|(?!hatari|hatamu)ha(?:tu|m|wa|u|i|li|ya|ki|vi|zi|pa)?(?:ku|ta|ja)\w{2,})\b/gi;

export const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").replace(/[’‘]/g, "'").toLowerCase();
export const squash = (s: string) => s.replace(/\s+/g, " ").trim();

export function words(s: string): string[] {
  return fold(s).replace(/\b(k?shs?)\.?(?=\d)/g, "$1 ").match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

/** Light plural folding only: enough for "roads"/"road" without merging different words. */
const stem = (w: string) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

export const contentTerms = (s: string): string[] => [
  ...new Set(words(s).filter((w) => (w.length > 2 || /\d/.test(w)) && !STOP.has(w)).map(stem)),
];

const SCALE: Record<string, number> = {
  thousand: 1e3, k: 1e3, elfu: 1e3, million: 1e6, m: 1e6, milioni: 1e6, mn: 1e6,
  billion: 1e9, b: 1e9, bn: 1e9, bilioni: 1e9, trillion: 1e12, tn: 1e12, trilioni: 1e12,
};

/** Numbers as values, so "2.3bn", "2.3 billion" and "2,300,000,000" are equal. */
export function numbers(s: string): number[] {
  const out: number[] = [];
  const t = fold(s).replace(/\b(k?shs?)\.?(?=\d)/g, "$1 ");
  // Kiswahili puts the scale first: "bilioni 2.3".
  const re = /(?:\b(elfu|milioni|bilioni|trilioni)\s+)?(\d[\d,]*(?:\.\d+)?)\s*(thousand|million|billion|trillion|milioni|bilioni|trilioni|elfu|bn|mn|tn|k|m|b)?\b/g;
  for (const m of t.matchAll(re)) {
    const n = Number(m[2]!.replace(/,/g, ""));
    if (Number.isFinite(n)) out.push(Math.round(n * (SCALE[m[1] ?? m[3] ?? ""] ?? 1) * 1000) / 1000);
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

export const negated = (s: string) => (fold(s).match(NEGATIONS)?.length ?? 0) % 2 === 1;

const ABBREVIATION = /\b(?:hon|sen|dr|mr|mrs|ms|prof|gen|rev|no|vol|sh|ksh|kshs|st|eng|amb|capt|col|gov|vs|art|sec)\.$/i;

export function sentences(s: string): string[] {
  const out: string[] = [];
  let current = "";
  for (const part of s.split(/(?<=[.!?])\s+|\n+/)) {
    current = current ? `${current} ${part}` : part;
    if (ABBREVIATION.test(current) || /\b[A-Z]\.$/.test(current)) continue;
    if (squash(current)) out.push(squash(current));
    current = "";
  }
  if (squash(current)) out.push(squash(current));
  return out;
}

const SW_HINT = /\b(ni|na|ya|wa|kwa|hii|hiyo|sasa|serikali|rais|uchaguzi|kura|habari|kweli|je|yetu|wananchi|pesa|amesema|bunge|sana|nini|tafadhali|asante|jambo|habari|picha|sauti|mtu|futa|niambie)\b/g;

export function guessLanguage(s: string): "en" | "sw" | null {
  const w = words(s);
  if (w.length === 0) return null;
  const hits = fold(s).match(SW_HINT)?.length ?? 0;
  if (hits >= 2 || (hits === 1 && w.length <= 3)) return hits / w.length >= 0.15 ? "sw" : "en";
  return w.length >= 4 ? "en" : null;
}

const OPINION = /\b(best|worst|should|must resign|deserve[sd]?|i think|i believe|in my opinion|beautiful|useless|greatest|bora zaidi|mbaya zaidi|nadhani|afadhali|lazima ajiuzulu)\b/i;
const PREDICTION = /\b(will (?:win|lose|become|resign|defeat)|going to (?:win|lose)|atashinda|atashindwa|watashinda|by 20(?:2[7-9]|3\d) .* will)\b/i;

export function claimKind(s: string): "fact" | "opinion" | "prediction" {
  if (PREDICTION.test(s)) return "prediction";
  // Someone's reported words are checkable even when the words are an opinion.
  if (OPINION.test(s) && !/\b(said|says|told|announced|amesema|alisema|ametangaza)\b/i.test(s)) return "opinion";
  return "fact";
}

/** Pick the part of a passage that best covers the terms, always as an exact substring of the squashed passage. */
export function bestExcerpt(passage: string, terms: string[], max = 320): string {
  const parts = sentences(passage);
  const want = new Set(terms);
  const score = (s: string) => contentTerms(s).filter((t) => want.has(t)).length;
  let best = 0;
  parts.forEach((p, i) => { if (score(p) > score(parts[best]!)) best = i; });
  let quote = parts[best] ?? "";
  // Neighbouring sentences give context, while they fit.
  for (let i = best + 1; i < parts.length && quote.length + parts[i]!.length + 1 <= max; i++) quote += ` ${parts[i]}`;
  if (quote.length <= max) return quote;
  const cut = quote.lastIndexOf(" ", max);
  return quote.slice(0, cut > 40 ? cut : max);
}
