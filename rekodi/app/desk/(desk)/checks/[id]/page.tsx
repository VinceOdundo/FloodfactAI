import Link from "next/link";
import { notFound } from "next/navigation";
import { attachFromPage, attachLink, publishCheck, removeEvidence, review, saveCheck } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { DeskMedia, type MediaRow } from "@/components/desk-media";
import { day, Quote } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { contentTerms } from "@/lib/core/text";
import { BLOCKER, VERDICT, VERDICTS, type Verdict } from "@/lib/core/verdicts";
import { one, rows } from "@/lib/db";
import { searchRecord } from "@/lib/record";

interface Check {
  id: string; slug: string; claim_id: string | null; claim_text: string; aliases: string[]; required_terms: string[]; verdict: Verdict | null;
  summary_en: string; summary_sw: string; body: string; subject_party: string | null; high_impact: boolean; media_ids: string[];
  revision: number; author_id: string; author: string; blockers: string[]; published: number | null;
}

export default async function EditCheck({ params, searchParams }: PageProps<"/desk/checks/[id]">) {
  const staff = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const c = await one<Check>(
    `select c.*, s.name as author, rekodi.publish_blockers(c.id) as blockers, (select max(revision) from rekodi.publications p where p.check_id = c.id) as published
     from rekodi.checks c join rekodi.staff s on s.id = c.author_id where c.id = $1`, [id]);
  if (!c) notFound();
  const q = String((await searchParams).q ?? "").trim().slice(0, 300) || c.claim_text;
  const [evidence, reviews, media, hits] = await Promise.all([
    rows<{ id: string; quote: string; speaker: string | null; title: string; page: number | null; is_primary: boolean; url: string }>("select * from rekodi.check_evidence where check_id = $1 order by created_at", [id]),
    rows<{ name: string; role: string; approved: boolean; note: string; revision: number; created_at: Date }>(
      "select s.name, s.role, r.approved, r.note, r.revision, r.created_at from rekodi.reviews r join rekodi.staff s on s.id = r.reviewer_id where r.check_id = $1 order by r.created_at desc", [id]),
    rows<MediaRow>(
      `select id, kind, text, bytes is not null as available from rekodi.media where id = any($1)
         or id in (select media_id from rekodi.claim_askers where claim_id = $2)`, [c.media_ids, c.claim_id]),
    searchRecord(q, { limit: 8 }),
  ]);
  const live = c.published === c.revision;
  const canReview = staff.role !== "checker" && staff.id !== c.author_id && !live;

  return (
    <div className="grid gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-14">
      <div>
        <h1 className="text-3xl leading-tight font-bold">{c.claim_text}</h1>
        <p className="mt-2 text-soft">Version {c.revision}, by {c.author}{live && <>. <Link className="link" href={`/checks/${c.slug}`}>Live on the website</Link></>}{c.published !== null && !live && ". An earlier version is live"}</p>

        {/* A new key after each save reloads the fields with what is stored. */}
        <ActionForm key={c.revision} action={saveCheck} submit="Save" className="mt-8 space-y-6 [&_label]:block [&_label]:font-medium">
          <input type="hidden" name="checkId" value={id} /><input type="hidden" name="revision" value={c.revision} />
          <label>Claim<textarea name="claim_text" rows={2} className="field mt-1.5 font-normal" defaultValue={c.claim_text} required /></label>
          <label>Verdict
            <select name="verdict" className="field mt-1.5 font-normal" defaultValue={c.verdict ?? ""}><option value="">Not decided</option>{VERDICTS.map((v) => <option key={v} value={v}>{VERDICT[v].en}: {VERDICT[v].meaning}</option>)}</select></label>
          <label>Answer in English <Hint>Two or three sentences. This is the WhatsApp reply.</Hint><textarea name="summary_en" rows={3} maxLength={700} className="field mt-1.5 font-normal" defaultValue={c.summary_en} /></label>
          <label>Answer in Kiswahili<textarea name="summary_sw" rows={3} maxLength={700} lang="sw" className="field mt-1.5 font-normal" defaultValue={c.summary_sw} /></label>
          <label>Full explanation <Hint>Website only.</Hint><textarea name="body" rows={6} className="field mt-1.5 font-normal" defaultValue={c.body} /></label>
          <div className="grid gap-6 sm:grid-cols-2">
            <label>Essential words <Hint>One per line. A message must contain all of them to get this verdict. Use | for alternatives: senate|seneti</Hint><textarea name="required_terms" rows={4} className="field mt-1.5 font-normal" defaultValue={c.required_terms.join("\n")} /></label>
            <label>Other wordings <Hint>One per line, English or Kiswahili, as people really write it.</Hint><textarea name="aliases" rows={4} className="field mt-1.5 font-normal" defaultValue={c.aliases.join("\n")} /></label>
          </div>
          <label>Party the claim is about <Hint>For the public neutrality report. Leave empty if none.</Hint><input name="subject_party" className="field mt-1.5 font-normal" defaultValue={c.subject_party ?? ""} /></label>
          {media.length > 0 && <fieldset><legend className="font-medium">Files people sent</legend><DeskMedia items={media} selected={c.media_ids} /></fieldset>}
          <label className="!flex items-start gap-3 !font-normal"><input type="checkbox" name="high_impact" defaultChecked={c.high_impact} className="mt-1 size-4 accent-accent" /><span><strong className="font-medium">High impact.</strong> Elections, violence, or someone&apos;s reputation. Needs a senior editor.</span></label>
        </ActionForm>

        <section className="mt-14">
          <h2 className="text-xl">Find evidence</h2>
          <form className="mt-3 mb-6 flex gap-2" role="search"><input className="field" type="search" name="q" defaultValue={q} aria-label="Search the archive" /><button className="btn-quiet">Search</button></form>
          {hits.map((h, i) => (
            <Quote key={`${h.documentId}${h.page}${i}`} hit={h} terms={contentTerms(q)}>
              <ActionForm action={attachFromPage} submit="Attach" quiet><input type="hidden" name="checkId" value={id} /><input type="hidden" name="documentId" value={h.documentId} /><input type="hidden" name="page" value={h.page} /><input type="hidden" name="quote" value={h.quote} /><input type="hidden" name="speaker" value={h.speaker ?? ""} /></ActionForm>
              <Link className="link" href={`/record/${h.documentId}?page=${h.page}&check=${id}`}>Choose other words</Link>
            </Quote>
          ))}
          {hits.length === 0 && <p className="text-soft">Nothing found. Try fewer words, or add the document under Archive.</p>}
        </section>
      </div>

      <aside className="space-y-10">
        <section className="rounded-md border border-ink/25 p-5">
          <h2 className="text-xl">{live ? "Published" : c.blockers.length ? "Before publishing" : "Ready to publish"}</h2>
          {live ? <p className="mt-2 text-soft">Change anything on the left to begin a correction.</p> : (
            <>
              <ul className="mt-3 space-y-2">{c.blockers.map((b) => <li key={b} className="flex gap-2.5"><span aria-hidden className="mt-[0.6rem] size-1.5 shrink-0 rounded-full bg-ink" />{BLOCKER[b]}</li>)}</ul>
              {c.blockers.length === 0 && staff.role === "checker" && <p className="mt-2 text-soft">An editor can publish it now.</p>}
              {c.blockers.length === 0 && staff.role !== "checker" && (
                <ActionForm action={publishCheck} submit={c.published === null ? "Publish" : "Publish correction"} className="mt-3 space-y-3"><input type="hidden" name="checkId" value={id} />
                  {c.published !== null && <label className="block">What was wrong, and what changed<textarea name="note" rows={3} required minLength={10} className="field mt-1.5" /></label>}</ActionForm>
              )}
            </>
          )}
        </section>

        <section>
          <h2 className="text-xl">Evidence</h2>
          <ul className="mt-3">{evidence.map((e) => (
            <li key={e.id} className="border-t border-line py-4"><p className="font-record">“{e.quote}”</p>
              <p className="mt-1.5 text-[0.95rem] text-soft">{[e.speaker, e.title, e.page && `page ${e.page}`].filter(Boolean).join(", ")}. {e.is_primary ? "Verified on the page." : <a className="link" href={e.url} rel="noopener">Secondary link</a>}</p>
              <ActionForm action={removeEvidence} submit="Remove" quiet className="mt-2"><input type="hidden" name="evidenceId" value={e.id} /></ActionForm></li>
          ))}{evidence.length === 0 && <li className="text-soft">None yet.</li>}</ul>
          <details className="mt-4"><summary className="min-h-11 cursor-pointer py-2.5 font-medium">Add a link that is not in the archive</summary>
            <ActionForm action={attachLink} submit="Add link" quiet className="mt-2 space-y-3"><input type="hidden" name="checkId" value={id} />
              <input name="title" className="field" placeholder="Title and publisher" aria-label="Title and publisher" required /><input name="url" type="url" className="field" placeholder="https://" aria-label="Address" required />
              <textarea name="quote" className="field" rows={2} placeholder="The words that matter" aria-label="Quote" required /></ActionForm>
          </details>
        </section>

        <section>
          <h2 className="text-xl">Reviews</h2>
          <ul className="mt-3 space-y-3">{reviews.map((r, i) => (
            <li key={i} className={r.revision === c.revision ? "" : "text-soft"}><strong className="font-semibold">{r.name}</strong> {r.approved ? "approved" : "asked for changes to"} version {r.revision}{r.revision !== c.revision && " (no longer counts)"}, {day(r.created_at)}.{r.note && <span className="block text-soft">{r.note}</span>}</li>
          ))}{reviews.length === 0 && <li className="text-soft">None yet.</li>}</ul>
          {canReview && (
            <ActionForm key={`r${c.revision}`} action={review} submit={`Submit review of version ${c.revision}`} className="mt-5 space-y-3">
              <input type="hidden" name="checkId" value={id} /><input type="hidden" name="revision" value={c.revision} />
              <fieldset className="space-y-1"><legend className="sr-only">Decision</legend>
                <label className="flex min-h-11 items-center gap-2.5"><input type="radio" name="decision" value="approve" required className="size-4 accent-accent" />I read the sources and agree</label>
                <label className="flex min-h-11 items-center gap-2.5"><input type="radio" name="decision" value="changes" className="size-4 accent-accent" />Needs changes</label></fieldset>
              <textarea name="note" rows={2} className="field" aria-label="Note" placeholder="Note (required for changes)" />
            </ActionForm>
          )}
          {staff.id === c.author_id && !live && <p className="mt-3 text-[0.95rem] text-soft">You wrote this, so two other people must review it.</p>}
        </section>
      </aside>
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <span className="mt-0.5 block text-[0.95rem] font-normal text-soft">{children}</span>;
}
