import "server-only";
import { bestMatch, sameClaim } from "@/lib/core/match";
import * as say from "@/lib/core/replies";
import type { Lang, Reply } from "@/lib/core/replies";
import { claimKind, guessLanguage, squash } from "@/lib/core/text";
import type { LiveCheck } from "@/lib/core/verdicts";
import { parseCommand, type Inbound } from "@/lib/core/whatsapp";
import { contactRef, decrypt, encrypt } from "@/lib/crypto";
import { one, pool, rows, transaction, type Db } from "@/lib/db";
import { env } from "@/lib/env";
import { enqueue, overLimit, type Job } from "@/lib/jobs";
import { extractClaims, readPicture, type Claim } from "@/lib/llm";
import * as media from "@/lib/media";
import { readingFor, tryReading } from "@/lib/reading";
import { searchRecord } from "@/lib/record";
import { downloadMedia, markRead, sendWhatsApp } from "@/lib/whatsapp";

/**
 * One engine for WhatsApp and the website, so what people try in the browser is
 * what they get on their phone. A published check always wins. Otherwise people
 * get an AI answer tied to official sources, or plain quotes from the archive.
 */
export type Channel = "whatsapp" | "web";
const HOURLY_LIMIT = 30;

interface Contact { id: string; channel: Channel; address_enc: string | null; lang: Lang; greeted_at: Date | null }
interface Message {
  id: string; contact_id: string; provider_id: string | null; kind: Inbound["kind"]; body: string | null;
  provider_media_id: string | null; media_id: string | null; viral: boolean;
}

/** Saves an incoming message. Null means we already have it. */
export async function receive(channel: Channel, address: string, m: Omit<Inbound, "from">, mediaId: string | null = null): Promise<string | null> {
  return transaction(async (db) => {
    const contact = (await one<{ id: string }>(
      `insert into rekodi.contacts (channel, ref, address_enc) values ($1, $2, $3)
       on conflict (channel, ref) do update set last_seen_at = now() returning id`,
      [channel, contactRef(channel, address), channel === "whatsapp" ? encrypt(address) : null], db))!;
    const saved = await one<{ id: string }>(
      `insert into rekodi.messages (contact_id, provider_id, direction, kind, body, provider_media_id, media_id, forwarded, viral)
       values ($1, $2, 'in', $3, $4, $5, $6, $7, $8) on conflict (provider_id) do nothing returning id`,
      [contact.id, m.id, m.kind, m.body?.slice(0, 8000) ?? null, m.mediaId, mediaId, m.forwarded, m.viral], db);
    if (saved && channel === "whatsapp") await enqueue("handle", { messageId: saved.id }, db);
    return saved?.id ?? null;
  });
}

export async function perform(job: Job): Promise<void> {
  const p = job.payload as { messageId?: string; messageIds?: string[]; checkId?: string };
  if (job.kind === "handle") await handle(p.messageId!);
  else if (job.kind === "send") await send(p.messageIds!);
  else await sendUpdates(p.checkId!);
}

/** After the last retry, a person takes over instead of the message going silent. */
export async function giveUp(job: Job): Promise<void> {
  if (job.kind !== "handle") return;
  const m = await one<Message>("select * from rekodi.messages where id = $1", [job.payload.messageId]);
  if (!m) return;
  const contact = (await one<Contact>("select * from rekodi.contacts where id = $1", [m.contact_id]))!;
  await askHuman(contact, m.id, "Automatic handling failed");
  await deliver(contact, [say.toHuman(contact.lang, "unreadable")]);
}

/** Works out the replies, stores them, and for WhatsApp queues them for sending. */
export async function handle(messageId: string): Promise<Reply[]> {
  const m = await one<Message>("select * from rekodi.messages where id = $1 and direction = 'in'", [messageId]);
  if (!m) return []; // the person deleted their data in the meantime
  const contact = (await one<Contact>("select * from rekodi.contacts where id = $1", [m.contact_id]))!;
  if (contact.channel === "whatsapp" && m.provider_id) await markRead(m.provider_id);

  const first = contact.greeted_at === null;
  if (first && m.kind === "text" && m.body) {
    // Guess once. A forward in English should not switch a Kiswahili speaker later.
    contact.lang = guessLanguage(m.body) ?? contact.lang;
    await pool.query("update rekodi.contacts set lang = $2 where id = $1", [contact.id, contact.lang]);
  }

  const command = m.kind === "text" && m.body ? parseCommand(m.body) : null;
  if (command === "delete") {
    const to = contact.address_enc && decrypt(contact.address_enc);
    await deleteContact(contact.id);
    const reply = say.deleted(contact.lang);
    if (to) await sendWhatsApp(to, reply);
    return [reply];
  }

  const replies = command ? await runCommand(contact, m, command) : await answer(contact, m);
  if (first && command !== "help" && replies[0]) {
    replies[0] = { ...replies[0], text: `${replies[0].text}\n\n${say.privacyLine(contact.lang)}` };
  }
  // Anything that was ready while WhatsApp's 24-hour window was closed.
  replies.push(...(await takeUpdates(contact)));
  await deliver(contact, replies);
  return replies;
}

async function runCommand(contact: Contact, m: Message, command: "help" | "human" | "en" | "sw"): Promise<Reply[]> {
  if (command === "help") return [say.welcome(contact.lang)];
  if (command === "human") {
    await askHuman(contact, m.id, "Asked for a person");
    return [say.toHuman(contact.lang, contact.channel === "web" ? "asked_web" : "asked")];
  }
  await pool.query("update rekodi.contacts set lang = $2 where id = $1", [contact.id, command]);
  return [say.languageSet(command)];
}

async function answer(contact: Contact, m: Message): Promise<Reply[]> {
  const l = contact.lang;
  if (m.kind === "button") return pressed(contact, m);
  if (await overLimit(`contact:${contact.id}`, HOURLY_LIMIT)) return [say.slowDown(l)];
  if (m.kind === "text" && m.body) return answerClaims(contact, await extractClaims(m.body), m);
  if (m.kind === "text" || m.kind === "unsupported") {
    await askHuman(contact, m.id, "Message type we cannot read");
    return [say.toHuman(l, "unreadable")];
  }

  const file = await mediaOf(m);
  if (!file) {
    await askHuman(contact, m.id, "File too large or of a type we cannot open");
    return [say.toHuman(l, "unreadable")];
  }
  if (file.stored.kind === "image") return answerPicture(contact, m, file);
  if (file.stored.kind === "document") {
    await askHuman(contact, m.id, "Forwarded document");
    return [say.toHuman(l, "unreadable")];
  }
  return answerRecording(contact, m, file);
}

interface File { stored: media.StoredMedia; bytes: Buffer }

async function mediaOf(m: Message): Promise<File | null> {
  if (m.media_id) {
    const row = await one<media.StoredMedia & { bytes: Buffer | null }>(
      "select id, kind, text, hashes::text[], bytes from rekodi.media where id = $1", [m.media_id]);
    return row?.bytes ? { stored: row, bytes: row.bytes } : null;
  }
  if (!m.provider_media_id) return null;
  let got: Awaited<ReturnType<typeof downloadMedia>>;
  try {
    got = await downloadMedia(m.provider_media_id);
  } catch (err) {
    if (err instanceof Error && /^(Cannot accept|File is too large)/.test(err.message)) return null;
    throw err; // network trouble: let the queue retry
  }
  const stored = await media.storeMedia(got.bytes, got.mime);
  await pool.query("update rekodi.messages set media_id = $2 where id = $1", [m.id, stored.id]);
  return { stored, bytes: got.bytes };
}

async function answerPicture(contact: Contact, m: Message, { stored, bytes }: File): Promise<Reply[]> {
  const similar = await media.similarPublished(stored.id);
  const exact = similar.find((s) => s.exact);
  if (exact) return [await giveCheck(contact, exact.check_id)];

  let seen: Awaited<ReturnType<typeof readPicture>> = null;
  try {
    seen = await readPicture(await media.forReading(bytes), m.body);
  } catch (err) {
    console.error("Could not open picture:", err instanceof Error ? err.message : err);
  }
  if (seen) await pool.query("update rekodi.media set text = $2 where id = $1", [stored.id, seen.words]);

  const same = similar.find((s) => media.sameContent("image", seen?.words ?? null, s));
  if (same) return [await giveCheck(contact, same.check_id)];

  const note = similar[0] ? `. Looks like the picture in "${similar[0].claim_text}"` : "";
  if (seen?.claims.length) {
    if (note) await askHuman(contact, m.id, `Similar picture, different words${note}`);
    return answerClaims(contact, seen.claims, m, stored.id);
  }
  // A caption can be checked even when the picture cannot be read.
  if (!seen && m.body) {
    await askHuman(contact, m.id, `Picture not read automatically${note}`);
    return answerClaims(contact, await extractClaims(m.body), m, stored.id);
  }
  await askHuman(contact, m.id, (seen ? "Picture without words: find where it came from" : "Picture not read automatically") + note);
  return [say.toHuman(contact.lang, seen ? "no_words" : "unreadable")];
}

async function answerRecording(contact: Contact, m: Message, { stored, bytes }: File): Promise<Reply[]> {
  const similar = await media.similarPublished(stored.id);
  const exact = similar.find((s) => s.exact);
  if (exact) return [await giveCheck(contact, exact.check_id)];
  if (similar[0]) await askHuman(contact, m.id, `Footage looks like "${similar[0].claim_text}". Check the sound and the edit`);

  let text = stored.text;
  if (!text) {
    try {
      text = await media.transcribe(bytes);
    } catch (err) {
      console.error("Transcription failed:", err instanceof Error ? err.message.slice(0, 200) : err);
    }
    if (text) await pool.query("update rekodi.media set text = $2 where id = $1", [stored.id, text]);
  }
  if (text) return [say.heard(contact.lang, text.length > 700 ? `${text.slice(0, 700)}…` : text, m.id)];
  if (!similar[0]) await askHuman(contact, m.id, stored.kind === "video" ? "Video to look into" : "Voice note to listen to");
  return [say.toHuman(contact.lang, "unreadable")];
}

const UUID = /^[0-9a-f-]{36}$/;

async function pressed(contact: Contact, m: Message): Promise<Reply[]> {
  const l = contact.lang;
  const [action, id = ""] = (m.body ?? "").split(":");
  if (action === "human") return runCommand(contact, m, "human");
  if (!UUID.test(id)) return [say.welcome(l)];

  if (action === "source") {
    const check = await liveCheck(id);
    return [check ? say.sourceOf(l, check) : say.welcome(l)];
  }
  if (action === "notify") {
    await pool.query("update rekodi.claim_askers set notify = true where claim_id = $1 and contact_id = $2", [id, contact.id]);
    return [say.willNotify(l, contact.channel)];
  }
  if (action === "heard" || action === "misheard") {
    // Only the person who sent the recording can answer for it.
    const original = await one<Message & { text: string | null }>(
      `select m.*, d.text from rekodi.messages m join rekodi.media d on d.id = m.media_id
       where m.id = $1 and m.contact_id = $2`, [id, contact.id]);
    if (!original?.text) return [say.welcome(l)];
    if (action === "heard") return answerClaims(contact, await extractClaims(original.text), original, original.media_id);
    await askHuman(contact, original.id, "Transcript was wrong");
    return [say.toHuman(l, "misheard")];
  }
  return [say.welcome(l)];
}

async function answerClaims(contact: Contact, claims: Claim[], m: Message, mediaId: string | null = null): Promise<Reply[]> {
  if (claims.length === 0) return [say.welcome(contact.lang)];
  const replies: Reply[] = [];
  // Side by side, because an AI answer takes a while.
  for (const reply of await Promise.all(claims.map((claim) => answerClaim(contact, claim, m, mediaId)))) {
    if (!replies.some((r) => r.text === reply.text)) replies.push(reply);
  }
  return replies;
}

async function answerClaim(contact: Contact, claim: Claim, m: Message, mediaId: string | null): Promise<Reply> {
  // A picture's words matching a check says nothing about whether the picture is genuine, but the claim itself is answered.
  const match = bestMatch(claim.text, await liveChecks());
  if (match) return giveCheck(contact, match.check.check_id);
  const kind = claim.kind === "fact" ? claimKind(claim.text) : claim.kind;
  if (kind !== "fact") {
    // Not something to mark true or false, but people still get the facts around it.
    const about = await tryReading(claim.text, claim.english);
    return about && about.kind !== "fact" ? say.reading(contact.lang, claim.text, about, null) : say.notCheckable(contact.lang, kind);
  }

  const saved = await recordClaim(contact, claim.text, m.viral, mediaId);
  const read = await readingFor(saved.id, claim.text, claim.english);
  if (read) return say.reading(contact.lang, claim.text, read, saved.id);
  const hits = await searchRecord(claim.english || claim.text, { strict: true, limit: 2 });
  return hits.length ? say.onRecord(contact.lang, hits, saved.id) : say.notChecked(contact.lang, saved.id, saved.submissions);
}

/** Groups repeat questions under one claim, counting each person once. */
async function recordClaim(contact: Contact, raw: string, viral: boolean, mediaId: string | null) {
  const text = squash(raw).slice(0, 1000);
  return transaction(async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtext('rekodi.claims'))"); // two people asking at once must not create two claims
    const near = await rows<{ id: string; text: string }>(
      `select id, text from rekodi.claims where status in ('new', 'checking') and similarity(text, $1) > 0.3
       order by similarity(text, $1) desc limit 20`, [text], db);
    const id = near.find((c) => sameClaim(c.text, text))?.id
      ?? (await one<{ id: string }>("insert into rekodi.claims (text, submissions) values ($1, 0) returning id", [text], db))!.id;
    const asked = await db.query(
      `insert into rekodi.claim_askers (claim_id, contact_id, media_id) values ($1, $2, $3)
       on conflict (claim_id, contact_id) do nothing`, [id, contact.id, mediaId]);
    return (await one<{ id: string; submissions: number }>(
      `update rekodi.claims set submissions = submissions + $2, viral = viral or $3, last_seen_at = now()
       where id = $1 returning id, submissions`, [id, asked.rowCount, viral], db))!;
  });
}

// Every published check is loaded per message: a few thousand rows take milliseconds. Beyond that, prefilter in SQL.
export const liveChecks = (db: Db = pool) => rows<LiveCheck>("select * from rekodi.live_checks", [], db);
export const liveCheck = (checkId: string) => one<LiveCheck>("select * from rekodi.live_checks where check_id = $1", [checkId]);

async function giveCheck(contact: Contact, checkId: string): Promise<Reply> {
  const check = (await liveCheck(checkId))!;
  await remember(contact.id, check);
  return say.checked(contact.lang, check, env.APP_URL);
}

/** So that a correction reaches everyone who was given the original. */
const remember = (contactId: string, check: LiveCheck) =>
  pool.query(
    `insert into rekodi.check_recipients (check_id, contact_id, revision) values ($1, $2, $3)
     on conflict (check_id, contact_id) do update set revision = excluded.revision`, [check.check_id, contactId, check.revision]);

async function askHuman(contact: Contact, messageId: string, reason: string) {
  await pool.query(
    `insert into rekodi.human_requests (contact_id, message_id, reason)
     select $1, $2, $3 where not exists
       (select 1 from rekodi.human_requests where message_id = $2 and reason = $3 and status = 'open')`,
    [contact.id, messageId, reason]);
}

// ── Sending ───────────────────────────────────────────────────────────────

/** Replies are stored before sending, so a failed send is retried without redoing the work. */
export async function deliver(contact: Pick<Contact, "id" | "channel">, replies: Reply[]) {
  if (replies.length === 0) return;
  await transaction(async (db) => {
    const ids: string[] = [];
    for (const r of replies) {
      ids.push((await one<{ id: string }>(
        `insert into rekodi.messages (contact_id, direction, kind, body, reply, sent_at)
         values ($1, 'out', 'text', $2, $3, case when $4 = 'web' then now() end) returning id`,
        [contact.id, r.text, r, contact.channel], db))!.id);
    }
    await db.query("update rekodi.contacts set greeted_at = coalesce(greeted_at, now()) where id = $1", [contact.id]);
    if (contact.channel === "whatsapp") await enqueue("send", { messageIds: ids }, db);
  });
}

async function send(messageIds: string[]) {
  for (const id of messageIds) {
    const row = await one<{ reply: Reply; address_enc: string }>(
      `select m.reply, c.address_enc from rekodi.messages m join rekodi.contacts c on c.id = m.contact_id
       where m.id = $1 and m.sent_at is null`, [id]);
    if (!row) continue;
    await sendWhatsApp(decrypt(row.address_enc), row.reply);
    await pool.query("update rekodi.messages set sent_at = now() where id = $1", [id]);
  }
}

/** Results this person asked for, and corrections to answers they were given. */
async function takeUpdates(contact: Contact, checkId: string | null = null): Promise<Reply[]> {
  const due = await rows<LiveCheck & { correction: boolean }>(
    `select l.*, r.check_id is not null as correction from rekodi.live_checks l
     left join rekodi.check_recipients r on r.check_id = l.check_id and r.contact_id = $1
     where ($2::uuid is null or l.check_id = $2) and (r.revision < l.revision
       or (r.check_id is null and exists (select 1 from rekodi.claims c join rekodi.claim_askers a on a.claim_id = c.id
            where c.check_id = l.check_id and a.contact_id = $1 and a.notify and a.notified_at is null)))`,
    [contact.id, checkId]);
  for (const check of due) {
    await remember(contact.id, check);
    await pool.query(
      `update rekodi.claim_askers a set notified_at = now() from rekodi.claims c
       where c.id = a.claim_id and c.check_id = $1 and a.contact_id = $2`, [check.check_id, contact.id]);
  }
  return due.map((c) => say.resultIn(contact.lang, c, env.APP_URL, c.correction));
}

/** Runs after publishing. WhatsApp allows free messages for 24 hours; later ones wait until the person writes again. */
async function sendUpdates(checkId: string) {
  const contacts = await rows<Contact>(
    `select distinct c.* from rekodi.contacts c
     left join rekodi.check_recipients r on r.contact_id = c.id and r.check_id = $1
     left join rekodi.claim_askers a on a.contact_id = c.id and a.notify
     left join rekodi.claims q on q.id = a.claim_id and q.check_id = $1
     where c.channel = 'whatsapp' and c.last_seen_at > now() - interval '23 hours 30 minutes'
       and (r.check_id is not null or q.id is not null)`, [checkId]);
  for (const contact of contacts) await deliver(contact, await takeUpdates(contact, checkId));
}

// ── Privacy ───────────────────────────────────────────────────────────────

export async function deleteContact(id: string) {
  await transaction(async (db) => {
    // Files and unanswered questions that only this person sent go too.
    const files = (await rows<{ media_id: string }>(
      "select distinct media_id from rekodi.messages where contact_id = $1 and media_id is not null", [id], db)).map((r) => r.media_id);
    await db.query(
      `delete from rekodi.claims c where status = 'new' and check_id is null
         and exists (select 1 from rekodi.claim_askers a where a.claim_id = c.id and a.contact_id = $1)
         and not exists (select 1 from rekodi.claim_askers a where a.claim_id = c.id and a.contact_id <> $1)
         and not exists (select 1 from rekodi.checks k where k.claim_id = c.id)`, [id]);
    await db.query("delete from rekodi.contacts where id = $1", [id]);
    await db.query(
      `delete from rekodi.media d where id = any($1)
         and not exists (select 1 from rekodi.messages where media_id = d.id)
         and not exists (select 1 from rekodi.checks where d.id = any(media_ids))
         and not exists (select 1 from rekodi.publications where d.id = any(media_ids))`, [files]);
  });
}

/** Routine clean-up. The periods here are the ones promised on the privacy page. */
export async function purge() {
  const days = env.RETENTION_DAYS;
  await pool.query("delete from rekodi.messages where created_at < now() - make_interval(days => $1)", [days]);
  await pool.query(
    `delete from rekodi.media d where created_at < now() - make_interval(days => $1)
       and not exists (select 1 from rekodi.messages where media_id = d.id)
       and not exists (select 1 from rekodi.checks where d.id = any(media_ids))
       and not exists (select 1 from rekodi.publications where d.id = any(media_ids))`, [days]);
  await pool.query("delete from rekodi.contacts where last_seen_at < now() - interval '180 days'");
  await pool.query("delete from rekodi.jobs where done_at < now() - interval '7 days'");
  await pool.query("delete from rekodi.rate_hits where at < now() - interval '1 day'");
  await pool.query("delete from rekodi.staff_sessions where expires_at < now()");
}
