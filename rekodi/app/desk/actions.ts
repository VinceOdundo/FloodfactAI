"use server";
import { refresh, revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/action-form";
import { requireStaff, signIn, signOut } from "@/lib/auth";
import { publish } from "@/lib/checks";
import { squash } from "@/lib/core/text";
import { VERDICTS } from "@/lib/core/verdicts";
import { audit, one, pool, ruleMessage, transaction } from "@/lib/db";
import { deliver } from "@/lib/engine";
import { overLimit } from "@/lib/jobs";
import { addDocument, IngestError } from "@/lib/record";
import { callerKey } from "@/lib/request";

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const uuid = (f: FormData, k: string) => {
  const v = get(f, k);
  if (!/^[0-9a-f-]{36}$/.test(v)) throw new Error("Bad id");
  return v;
};
const list = (s: string) => [...new Set(s.split("\n").map(squash).filter(Boolean))];

/** Turns a refusal by the database rules into a message. Anything else is a real error. */
async function guarded(work: () => Promise<unknown>, done: string): Promise<ActionState> {
  try {
    await work();
  } catch (err) {
    const message = ruleMessage(err);
    if (!message) throw err;
    return { error: message };
  }
  refresh();
  return { done };
}

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const email = get(form, "email").toLowerCase().slice(0, 200);
  const caller = callerKey(await headers());
  if ((await overLimit(`login:${caller}`, 20)) || (await overLimit(`login:${caller}:${email}`, 8)) || (await overLimit(`login:${email}`, 100))) return { error: "Too many attempts. Try again in an hour." };
  const staff = await signIn(email, String(form.get("password") ?? "").slice(0, 200));
  if (!staff) return { error: "That email and password do not match" };
  await audit(staff.email, "sign_in", staff.id);
  redirect("/desk");
}

export async function logout() {
  await signOut();
  redirect("/desk/login");
}

export async function startCheck(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const claimId = form.get("claimId") ? uuid(form, "claimId") : null;
  const text = squash(get(form, "text")).slice(0, 500);
  if (text.length < 10) return { error: "Write the claim as one full sentence" };
  const slug = `${text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "") || "check"}-${Date.now().toString(36)}`;
  const id = await transaction(async (db) => {
    const check = (await one<{ id: string }>(
      `insert into rekodi.checks (slug, claim_id, claim_text, author_id, media_ids) values ($1, $2, $3, $4,
         coalesce((select array_agg(distinct media_id) from rekodi.claim_askers where claim_id = $2 and media_id is not null), '{}')) returning id`,
      [slug, claimId, text, staff.id], db))!;
    if (claimId) await db.query("update rekodi.claims set status = 'checking' where id = $1 and status = 'new'", [claimId]);
    await audit(staff.email, "start_check", check.id, { claimId }, db);
    return check.id;
  });
  redirect(`/desk/checks/${id}`);
}

export async function declineClaim(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid(form, "claimId");
  const reason = get(form, "reason").slice(0, 500);
  if (reason.length < 5) return { error: "Say why, so the decision can be reviewed" };
  await pool.query("update rekodi.claims set status = 'declined', decline_reason = $2 where id = $1 and status <> 'checked'", [id, reason]);
  await audit(staff.email, "decline_claim", id, { reason });
  redirect("/desk");
}

export async function saveCheck(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid(form, "checkId");
  const verdict = get(form, "verdict");
  const claim = squash(get(form, "claim_text")).slice(0, 500);
  if (claim.length < 10) return { error: "Write the claim as one full sentence" };
  const media = form.getAll("media").map(String).filter((m) => /^[0-9a-f-]{36}$/.test(m));
  // Refuse to overwrite an edit someone else saved while this page was open.
  const saved = await pool.query(
    `update rekodi.checks set claim_text = $3, aliases = $4, required_terms = $5, verdict = $6, summary_en = $7, summary_sw = $8,
       body = $9, subject_party = $10, high_impact = $11, media_ids = $12 where id = $1 and revision = $2`,
    [id, Number(form.get("revision")), claim, list(get(form, "aliases")), list(get(form, "required_terms")),
      (VERDICTS as readonly string[]).includes(verdict) ? verdict : null, get(form, "summary_en").slice(0, 700), get(form, "summary_sw").slice(0, 700),
      get(form, "body").slice(0, 20_000), get(form, "subject_party").slice(0, 100) || null, form.get("high_impact") === "on", media]);
  if (!saved.rowCount) return { error: "Someone else changed this check. Copy your text, reload the page and try again." };
  await audit(staff.email, "save_check", id);
  refresh();
  return { done: "Saved" };
}

export async function attachFromPage(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const checkId = uuid(form, "checkId");
  const result = await guarded(async () => {
    await pool.query(
      "insert into rekodi.check_evidence (check_id, document_id, page, quote, speaker, url, title) values ($1, $2, $3, $4, $5, 'https://set-by-database', '')",
      [checkId, uuid(form, "documentId"), Number(form.get("page")), get(form, "quote").slice(0, 2000), get(form, "speaker").slice(0, 200) || null]);
    await audit(staff.email, "attach_evidence", checkId);
  }, "Attached");
  if (result?.done) redirect(`/desk/checks/${checkId}`);
  return result;
}

export async function attachLink(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const checkId = uuid(form, "checkId");
  const url = get(form, "url");
  const quote = get(form, "quote");
  if (!URL.canParse(url) || new URL(url).protocol !== "https:") return { error: "Use a full address starting with https://" };
  if (quote.length < 12) return { error: "Quote at least a few words from the source" };
  if (!get(form, "title")) return { error: "Give the source a title" };
  return guarded(async () => {
    await pool.query("insert into rekodi.check_evidence (check_id, quote, url, title) values ($1, $2, $3, $4)", [checkId, quote.slice(0, 2000), url, get(form, "title").slice(0, 300)]);
    await audit(staff.email, "attach_link", checkId, { url });
  }, "Added as a secondary source");
}

export async function removeEvidence(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid(form, "evidenceId");
  const row = await one<{ check_id: string; quote: string }>("delete from rekodi.check_evidence where id = $1 returning check_id, quote", [id]);
  if (row) await audit(staff.email, "remove_evidence", row.check_id, { quote: row.quote });
  refresh();
  return null;
}

export async function review(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("editor", "senior");
  const id = uuid(form, "checkId");
  const approved = form.get("decision") === "approve";
  const note = get(form, "note").slice(0, 2000);
  if (!approved && note.length < 5) return { error: "Say what needs to change" };
  return guarded(async () => {
    await pool.query(
      `insert into rekodi.reviews (check_id, revision, reviewer_id, approved, note) values ($1, $2, $3, $4, $5)
       on conflict (check_id, revision, reviewer_id) do update set approved = excluded.approved, note = excluded.note, created_at = now()`,
      [id, Number(form.get("revision")), staff.id, approved, note]);
    await audit(staff.email, approved ? "approve" : "request_changes", id, { revision: Number(form.get("revision")), note });
  }, approved ? "Approved" : "Sent back to the author");
}

export async function publishCheck(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff("editor", "senior");
  const result = await guarded(() => publish(uuid(form, "checkId"), staff, get(form, "note") || null), "Published. People who asked are being told.");
  revalidatePath("/", "layout");
  return result;
}

export async function answerPerson(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const id = uuid(form, "requestId");
  const reply = get(form, "reply").slice(0, 3000);
  const row = await one<{ id: string; channel: "whatsapp" | "web"; open: boolean; status: string }>(
    `select c.id, c.channel, r.status, c.last_seen_at > now() - interval '24 hours' as open
     from rekodi.human_requests r join rekodi.contacts c on c.id = r.contact_id where r.id = $1`, [id]);
  if (!row || row.status === "closed") return { error: "Someone already closed this" };
  if (reply && row.channel === "web") return { error: "This person used the website, so we cannot message them. Close it without a reply." };
  if (reply && !row.open) return { error: "WhatsApp only allows replies within 24 hours of the person's last message. Close it without a reply." };
  if (reply) await deliver(row, [{ text: reply }]);
  await pool.query("update rekodi.human_requests set status = 'closed', closed_at = now(), reply = $2 where id = $1", [id, reply || null]);
  await audit(staff.email, "close_request", id, { replied: Boolean(reply) });
  refresh();
  return { done: reply ? "Sent" : "Closed" };
}

export async function archiveDocument(_: ActionState, form: FormData): Promise<ActionState> {
  const staff = await requireStaff();
  const url = get(form, "url");
  const title = get(form, "title").slice(0, 300);
  const date = get(form, "date");
  if (!title) return { error: "Give the document a title" };
  try {
    const id = await addDocument(url, title, /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null);
    await audit(staff.email, "archive_document", id, { url });
  } catch (err) {
    if (err instanceof IngestError) return { error: err.message };
    console.error("Archiving failed:", err instanceof Error ? err.message : err);
    return { error: "We could not fetch or read that document" };
  }
  refresh();
  return { done: "Saved and searchable" };
}
