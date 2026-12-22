import { randomUUID } from "node:crypto";
import { one, pool } from "@/lib/db";

export const id = async (sql: string, params: unknown[] = []) => (await one<{ id: string }>(sql, params))!.id;

export const staff = (role: string) =>
  id("insert into rekodi.staff (email, name, role, password_hash) values ($1, 'Test', $2, 'x') returning id", [`${randomUUID()}@test.local`, role]);

export const PAGE = "Hon. Example said the   Committee\napproved KSh 40 million for the Kibera clinic on Tuesday.";

export async function archivedDocument(source = "hansard", text = PAGE) {
  const doc = await id(
    "insert into rekodi.documents (source_id, url, title, sha256, page_count) values ($1, $2, 'Test document', 'abc', 1) returning id",
    [source, `https://parliament.go.ke/${randomUUID()}.pdf`]);
  await pool.query("insert into rekodi.document_pages values ($1, 1, $2)", [doc, text]);
  await pool.query("insert into rekodi.passages (document_id, page, ord, speaker, constituency, party, text) values ($1, 1, 0, 'Hon. Example', 'Test North', 'ABC', $2)", [doc, text.replace(/\s+/g, " ")]);
  return doc;
}

export async function draft(author: string, over: Record<string, unknown> = {}) {
  const v = {
    slug: `t-${randomUUID()}`, claim_text: "The Committee approved KSh 40 million for the Kibera clinic", verdict: "true",
    summary_en: "The committee approved the money on Tuesday.", summary_sw: "Kamati iliidhinisha pesa hizo siku ya Jumanne.",
    required_terms: ["kibera", "clinic"], high_impact: false, claim_id: null, media_ids: [], ...over,
  };
  return id(
    `insert into rekodi.checks (slug, claim_text, verdict, summary_en, summary_sw, required_terms, high_impact, claim_id, media_ids, author_id)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
    [v.slug, v.claim_text, v.verdict, v.summary_en, v.summary_sw, v.required_terms, v.high_impact, v.claim_id, v.media_ids, author]);
}

export const attach = (check: string, document: string | null, quote = "Committee approved KSh 40 million", page: number | null = 1) =>
  pool.query("insert into rekodi.check_evidence (check_id, document_id, page, quote, url, title, is_primary) values ($1,$2,$3,$4,'https://example.org','x',true)", [check, document, page, quote]);

export const approve = (check: string, reviewer: string, approved = true) =>
  pool.query("insert into rekodi.reviews (check_id, revision, reviewer_id, approved) select id, revision, $2, $3 from rekodi.checks where id = $1", [check, reviewer, approved]);

/** A complete, approved check, ready to publish. */
export async function readyCheck(over: Record<string, unknown> = {}) {
  const [author, a, b] = [await staff("checker"), await staff("editor"), await staff("senior")];
  const check = await draft(author, over);
  await attach(check, await archivedDocument());
  await approve(check, a);
  await approve(check, b);
  return { check, author, a, b };
}
