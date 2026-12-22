import { afterAll, describe, expect, it } from "vitest";
import { one, pool } from "@/lib/db";
import { approve, archivedDocument, attach, draft, readyCheck, staff } from "./helpers";

afterAll(() => pool.end());
const blockers = async (c: string) => (await one<{ b: string[] }>("select rekodi.publish_blockers($1) as b", [c]))!.b;
const publish = (c: string, by: string, note: string | null = null) => pool.query("select rekodi.publish_check($1, $2, $3)", [c, by, note]);

describe("quotes", () => {
  it("accepts words that are on the page, ignoring line breaks", async () => {
    const c = await draft(await staff("checker"));
    await attach(c, await archivedDocument(), "the Committee approved KSh 40 million");
  });
  it.each(["the Committee approved KSh 400 million", "the Committee rejected KSh 40 million", "the committee approved KSh 40 million"])(
    "refuses altered words: %s", async (quote) => {
      const c = await draft(await staff("checker"));
      await expect(attach(c, await archivedDocument(), quote)).rejects.toThrow("not on that page");
    });
  it("refuses a page that does not exist", async () => {
    const c = await draft(await staff("checker"));
    await expect(attach(c, await archivedDocument(), undefined, 9)).rejects.toThrow("not on that page");
  });
  it("never counts a bare link as primary evidence, whatever the app claims", async () => {
    const c = await draft(await staff("checker"));
    await attach(c, null);
    expect((await one<{ is_primary: boolean }>("select is_primary from rekodi.check_evidence where check_id = $1", [c]))!.is_primary).toBe(false);
    expect(await blockers(c)).toContain("primary_evidence");
  });
});

describe("approvals", () => {
  it("lists everything missing from an empty draft", async () => {
    const c = await draft(await staff("checker"), { verdict: null, summary_en: "", summary_sw: "", required_terms: [], high_impact: true });
    expect((await blockers(c)).sort()).toEqual(["primary_evidence", "required_terms", "senior_approval", "summary_en", "summary_sw", "two_approvals", "verdict"]);
  });
  it("refuses an author's own approval, and a checker's", async () => {
    const author = await staff("editor");
    const c = await draft(author);
    await expect(approve(c, author)).rejects.toThrow("cannot review their own");
    await expect(approve(c, await staff("checker"))).rejects.toThrow("Only editors");
  });
  it("needs a senior editor for high-impact checks", async () => {
    const c = await draft(await staff("checker"), { high_impact: true });
    await attach(c, await archivedDocument());
    await approve(c, await staff("editor"));
    await approve(c, await staff("editor"));
    expect(await blockers(c)).toEqual(["senior_approval"]);
  });
  it.each([
    ["the verdict", (c: string) => pool.query("update rekodi.checks set verdict = 'false' where id = $1", [c])],
    ["the evidence", async (c: string) => attach(c, await archivedDocument())],
    ["the essential words", (c: string) => pool.query("update rekodi.checks set required_terms = '{x}' where id = $1", [c])],
  ])("voids approvals when %s changes", async (_, change) => {
    const { check } = await readyCheck();
    expect(await blockers(check)).toEqual([]);
    await change(check);
    expect(await blockers(check)).toEqual(["two_approvals"]);
  });
  it("stops counting an editor who has left", async () => {
    const { check, a } = await readyCheck();
    await pool.query("update rekodi.staff set active = false where id = $1", [a]);
    expect(await blockers(check)).toEqual(["two_approvals"]);
  });
  it("lets one editor's objection block publishing", async () => {
    const { check } = await readyCheck();
    await approve(check, await staff("editor"), false);
    expect(await blockers(check)).toEqual(["changes_requested"]);
  });
});

describe("publishing", () => {
  it("refuses an unapproved check even with direct database access", async () => {
    const c = await draft(await staff("checker"));
    const editor = await staff("editor");
    await expect(publish(c, editor)).rejects.toThrow("Not ready to publish");
    await expect(pool.query(
      `insert into rekodi.publications (check_id, revision, slug, claim_text, aliases, required_terms, verdict, summary_en, summary_sw, body, high_impact, media_ids, evidence, published_by)
       values ($1, 1, 'x', 'x', '{}', '{}', 'true', 'x', 'x', '', false, '{}', '[]', $2)`, [c, editor])).rejects.toThrow("Not ready to publish");
  });
  it("refuses a publisher who is not an editor", async () => {
    const { check, author } = await readyCheck();
    await expect(publish(check, author)).rejects.toThrow("Only editors can publish");
  });
  it("cannot be edited or deleted afterwards", async () => {
    const { check, a } = await readyCheck();
    await publish(check, a);
    await expect(pool.query("update rekodi.publications set verdict = 'false' where check_id = $1", [check])).rejects.toThrow("append-only");
    await expect(pool.query("delete from rekodi.publications where check_id = $1", [check])).rejects.toThrow("append-only");
    await expect(pool.query("delete from rekodi.checks where id = $1", [check])).rejects.toThrow();
  });
  it("keeps both versions of a correction and demands an explanation", async () => {
    const { check, a, b } = await readyCheck();
    await publish(check, a);
    await pool.query("update rekodi.checks set verdict = 'misleading' where id = $1", [check]);
    await approve(check, a);
    await approve(check, b);
    await expect(publish(check, a)).rejects.toThrow("correction_note");
    await publish(check, a, "The money was for two clinics, not one.");
    const all = await pool.query("select verdict from rekodi.publications where check_id = $1 order by id", [check]);
    expect(all.rows.map((r) => r.verdict)).toEqual(["true", "misleading"]);
    expect((await one("select verdict from rekodi.live_checks where check_id = $1", [check]))!.verdict).toBe("misleading");
  });
});

it("refuses to rewrite the archive or the audit log", async () => {
  const doc = await archivedDocument();
  await expect(pool.query("update rekodi.document_pages set text = 'x' where document_id = $1", [doc])).rejects.toThrow("append-only");
  await expect(pool.query("update rekodi.documents set sha256 = 'x' where id = $1", [doc])).rejects.toThrow("append-only");
  await pool.query("insert into rekodi.audit (actor, action, entity) values ('t', 't', 't')");
  await expect(pool.query("delete from rekodi.audit")).rejects.toThrow("append-only");
});

it("has row level security on every table", async () => {
  const open = await pool.query("select relname from pg_class where relnamespace = 'rekodi'::regnamespace and relkind = 'r' and not relrowsecurity");
  expect(open.rows).toEqual([]);
});
