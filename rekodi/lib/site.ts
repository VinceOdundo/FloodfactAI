import "server-only";
import type { LiveCheck } from "@/lib/core/verdicts";
import { rows } from "@/lib/db";

export const latestChecks = (limit = 100, q = "") =>
  rows<LiveCheck>(
    `select * from rekodi.live_checks
     where $2 = '' or claim_text ilike '%' || $2 || '%' or summary_en ilike '%' || $2 || '%' or summary_sw ilike '%' || $2 || '%'
     order by published_at desc limit $1`, [limit, q.replace(/[\\%_]/g, "\\$&")]);

export interface Doc { id: string; title: string; url: string; doc_date: string | null; page_count: number; sha256: string; fetched_at: Date; publisher: string; passages: number }
const DOC = `select d.id, d.title, d.url, d.doc_date, d.page_count, d.sha256, d.fetched_at, s.publisher,
  (select count(*)::int from rekodi.passages p where p.document_id = d.id) as passages
  from rekodi.documents d join rekodi.sources s on s.id = d.source_id`;
export const latestDocs = (limit: number) => rows<Doc>(`${DOC} order by d.doc_date desc nulls last, d.title limit $1`, [limit]);
export const getDoc = async (id: string) => (/^[0-9a-f-]{36}$/.test(id) ? (await rows<Doc>(`${DOC} where d.id = $1`, [id]))[0] ?? null : null);

/** The first two are discussed in recent sittings. The third shows what happens when we have nothing. */
export const EXAMPLES = ["SHA has not paid hospitals", "Kenya has borrowed more money locally", "Je, bunge limepitisha Mswada wa Fedha 2026?"];

export const archiveSize = async () =>
  (await rows<{ documents: number; pages: number }>("select count(*)::int as documents, coalesce(sum(page_count), 0)::int as pages from rekodi.documents"))[0]!;
