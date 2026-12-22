import "server-only";
import { getDocumentProxy } from "unpdf";
import { hansardLinks, parseHansard, parseReport, parseSittingDate } from "@/lib/core/hansard";
import type { RecordHit } from "@/lib/core/replies";
import { bestExcerpt, contentTerms, squash } from "@/lib/core/text";
import { sha256 } from "@/lib/crypto";
import { one, rows, transaction, type Db } from "@/lib/db";

const MAX_PDF = 60 * 1024 * 1024;
const LISTINGS = [
  "https://parliament.go.ke/the-national-assembly/house-business/hansard",
  "https://parliament.go.ke/the-senate/house-business/hansard",
];

export class IngestError extends Error {}

export interface Source {
  id: string; name: string; publisher: string; url: string; hosts: string[]; is_primary: boolean;
  proves: string; ingest: "auto" | "manual" | "link_only"; licence_note: string | null;
}

export const sources = () =>
  rows<Source & { documents: number; latest: string | null }>(
    `select s.*, count(d.id)::int as documents, max(d.doc_date) as latest
     from rekodi.sources s left join rekodi.documents d on d.source_id = s.id group by s.id order by documents desc, s.name`
  );

/** Only fetches from hosts listed for a source, and re-checks after every redirect. */
export async function officialFetch(url: string, hosts: string[], maxBytes = MAX_PDF): Promise<Buffer> {
  let next = url;
  for (let hop = 0; hop < 4; hop++) {
    const u = URL.canParse(next) ? new URL(next) : null;
    if (!u || u.protocol !== "https:" || u.port || u.username || !hosts.includes(u.hostname)) {
      throw new IngestError("That address is not on an official source we accept");
    }
    const res = await fetch(u, {
      redirect: "manual",
      signal: AbortSignal.timeout(90_000),
      headers: { "User-Agent": "RekodiArchive/1.0" },
    });
    if (res.status >= 300 && res.status < 400) {
      next = new URL(res.headers.get("location") ?? "", u).href;
      continue;
    }
    if (!res.ok || !res.body) throw new IngestError(`The source answered with HTTP ${res.status}`);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > maxBytes) throw new IngestError("That file is too large");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
  throw new IngestError("Too many redirects");
}

export async function pdfPages(bytes: Buffer): Promise<string[]> {
  if (bytes.subarray(0, 5).toString() !== "%PDF-") throw new IngestError("That file is not a PDF");
  const pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
  try {
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const content = await (await pdf.getPage(i)).getTextContent();
      // Postgres text cannot hold NUL, and odd PDF spaces would stop quotes from matching.
      pages.push(content.items.map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : "") : "")).join("")
        .replaceAll("\0", "").replace(/[^\S\n]+/g, " "));
    }
    return pages;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

export async function saveDocument(input: { sourceId: string; url: string; title: string; date: string | null; bytes: Buffer }): Promise<string> {
  const pages = await pdfPages(input.bytes);
  const passages = input.sourceId === "hansard" ? parseHansard(pages) : parseReport(pages);
  if (passages.length === 0) throw new IngestError("No readable text. It is probably a scan, so link to it instead");

  return transaction(async (db) => {
    const doc = await one<{ id: string }>(
      `insert into rekodi.documents (source_id, url, title, doc_date, sha256, page_count) values ($1,$2,$3,$4,$5,$6)
       on conflict (url) do nothing returning id`,
      [input.sourceId, input.url, input.title, input.date, sha256(input.bytes), pages.length], db);
    if (!doc) throw new IngestError("That document is already in the archive");
    await db.query("insert into rekodi.document_files (document_id, bytes) values ($1, $2)", [doc.id, input.bytes]);
    await db.query(
      "insert into rekodi.document_pages (document_id, page, text) select $1, ord, t from unnest($2::text[]) with ordinality u(t, ord)",
      [doc.id, pages]);
    await db.query(
      `insert into rekodi.passages (document_id, page, ord, speaker, constituency, party, text)
       select $1, * from unnest($2::int[], $3::int[], $4::text[], $5::text[], $6::text[], $7::text[])`,
      [doc.id, ...(["page", "ord", "speaker", "constituency", "party", "text"] as const).map((k) => passages.map((p) => p[k]))]);
    return doc.id;
  });
}

/** Adds one official PDF by address. */
export async function addDocument(url: string, title: string, date: string | null): Promise<string> {
  const host = URL.canParse(url) ? new URL(url).hostname : "";
  const source = await one<Source>("select * from rekodi.sources where $1 = any(hosts)", [host]);
  if (!source) throw new IngestError("That address is not on an official source we accept");
  if (source.ingest === "link_only") throw new IngestError(source.licence_note ?? "We may only link to this source");
  const clean = new URL(url);
  clean.hash = "";
  return saveDocument({ sourceId: source.id, url: clean.href, title, date, bytes: await officialFetch(clean.href, source.hosts) });
}

/** Fetches Hansard sittings we do not have yet, newest first. */
export async function ingestHansard(limit: number, log: (line: string) => void = () => undefined): Promise<number> {
  const source = (await one<Source>("select * from rekodi.sources where id = 'hansard'"))!;
  const found: Array<{ url: string; title: string; date: string | null }> = [];
  for (const listing of LISTINGS) {
    const house = listing.includes("senate") ? "Senate" : "National Assembly";
    try {
      const html = (await officialFetch(listing, source.hosts, 5 * 1024 * 1024)).toString("utf8");
      for (const url of hansardLinks(html, listing)) {
        const date = parseSittingDate(url);
        const part = /\(([AP]|M)\)/.exec(decodeURIComponent(url))?.[1];
        const sitting = part === "P" ? ", afternoon" : part === "A" || part === "M" ? ", morning" : "";
        found.push({ url, date, title: `${house} Hansard, ${date ? longDate(date) : "undated"}${sitting}` });
      }
    } catch (err) {
      log(`Could not read ${house} listing: ${err instanceof Error ? err.message : err}`);
    }
  }
  const known = new Set((await rows<{ url: string }>("select url from rekodi.documents where source_id = 'hansard'")).map((r) => r.url));
  const fresh = found
    .filter((f, i) => !known.has(f.url) && found.findIndex((g) => g.url === f.url) === i)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
    .slice(0, limit);

  let saved = 0;
  for (const doc of fresh) {
    try {
      await saveDocument({ sourceId: "hansard", ...doc, bytes: await officialFetch(doc.url, source.hosts) });
      saved++;
      log(`Saved ${doc.title}`);
    } catch (err) {
      log(`Skipped ${doc.title}: ${err instanceof Error ? err.message : err}`);
    }
  }
  return saved;
}

export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Postgres files "housing" and "the House" under the same root, and every sitting mentions the House. */
const sameWord = (text: string, term: string) => `(${term} <> 'housing' or ${text} ~* '\\mhousing')`;

/**
 * Finds passages that mention what the text is about. `strict` is for automatic
 * replies, where a loose match would mislead: see `onTopic`. Every quote is checked against the archived page before it
 * leaves this function.
 */
export async function searchRecord(text: string, opts: { limit?: number; strict?: boolean; db?: Db } = {}): Promise<RecordHit[]> {
  const terms = contentTerms(text).slice(0, 16);
  if (terms.length === 0 || (opts.strict && terms.length < 2)) return [];
  const limit = opts.limit ?? 20;
  const need = opts.strict ? Math.max(2, Math.ceil(terms.length * 0.7)) : Math.max(1, Math.ceil(terms.length * 0.5));

  const found = await lookUp(terms, need, opts.strict ? 40 : limit, opts.db);

  const hits = found.flatMap(({ text: passage, page_text, ...hit }) => {
    const quote = bestExcerpt(passage, terms);
    return quote.length >= 12 && squash(page_text).includes(quote) ? [{ ...hit, quote }] : [];
  });
  return opts.strict ? (await onTopic(hits, terms, opts.db)).slice(0, limit) : hits;
}

/** Whole passages for the AI to read, with the page they came from. */
export async function passagesFor(query: string, limit = 8) {
  const terms = contentTerms(query).slice(0, 16);
  if (terms.length === 0) return [];
  const found = await lookUp(terms, Math.max(1, Math.ceil(terms.length * 0.5)), limit);
  return found.map((f) => ({ ...f, text: f.text.length > 2200 ? bestExcerpt(f.text, terms, 2200) : f.text }));
}

type Row = Omit<RecordHit, "quote"> & { text: string; page_text: string; proves: string };
const lookUp = (terms: string[], need: number, limit: number, db?: Db) =>
  rows<Row>(
    `with q as (select string_agg(plainto_tsquery('english', t)::text, ' | ')
                         filter (where plainto_tsquery('english', t)::text <> '')::tsquery as any_term
                from unnest($1::text[]) t),
     hits as (
       select p.*, (select count(*) from unnest($1::text[]) t where p.tsv @@ plainto_tsquery('english', t) and ${sameWord("p.text", "t")}) as matched, ts_rank_cd(p.tsv, q.any_term, 1) as rank
       from rekodi.passages p, q where p.tsv @@ q.any_term)
     select h.document_id as "documentId", d.title, d.url, h.page, d.doc_date as date, s.publisher as source, s.proves,
       h.speaker, h.constituency, h.party, h.text, g.text as page_text
     from hits h
     join rekodi.documents d on d.id = h.document_id
     join rekodi.sources s on s.id = d.source_id
     join rekodi.document_pages g on g.document_id = h.document_id and g.page = h.page
     where h.matched >= $2
     order by h.matched desc, h.rank desc, d.doc_date desc nulls last limit $3`,
    [terms, need, limit], db);

/**
 * Keeps a quote only if the quote itself, not just the speech around it, has
 * at least 70% of the claim's words, every figure, and the rarer half of the
 * words. "Bill" and "House" are on every page; "Finance" and "2026" are what
 * the claim is about.
 */
async function onTopic(hits: RecordHit[], terms: string[], db?: Db): Promise<RecordHit[]> {
  if (hits.length === 0) return [];
  const [ranked, present] = await Promise.all([
    rows<{ t: string; n: number }>(
      `select t, (select count(*)::int from rekodi.passages where tsv @@ plainto_tsquery('english', t)) as n
       from unnest($1::text[]) t where numnode(plainto_tsquery('english', t)) > 0 order by n`, [terms], db),
    rows<{ i: number; found: string[] }>(
      `select i::int, array_agg(t) as found from unnest($1::text[]) with ordinality q(quote, i), unnest($2::text[]) t
       where rekodi.fts(quote) @@ plainto_tsquery('english', t) and ${sameWord("quote", "t")} group by i`, [hits.map((h) => h.quote), terms], db),
  ]);
  const required = new Set([...ranked.slice(0, Math.ceil(ranked.length / 2)).map((c) => c.t), ...terms.filter((t) => /\d/.test(t))]);
  const good = new Set(present
    .filter((p) => p.found.length >= ranked.length * 0.7 && [...required].every((t) => p.found.includes(t)))
    .map((p) => p.i - 1));
  return hits.filter((_, i) => good.has(i));
}
