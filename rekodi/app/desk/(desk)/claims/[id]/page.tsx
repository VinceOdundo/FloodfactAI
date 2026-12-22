import { notFound, redirect } from "next/navigation";
import { declineClaim, startCheck } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { DeskMedia, type MediaRow } from "@/components/desk-media";
import { day, Quote } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { headline } from "@/lib/core/replies";
import type { Reading } from "@/lib/core/reading";
import { contentTerms } from "@/lib/core/text";
import { pageLink } from "@/lib/core/verdicts";
import { one, rows } from "@/lib/db";
import { searchRecord } from "@/lib/record";

export default async function Claim({ params }: PageProps<"/desk/claims/[id]">) {
  await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const claim = await one<{ text: string; status: string; submissions: number; viral: boolean; first_seen_at: Date; decline_reason: string | null }>("select * from rekodi.claims where id = $1", [id]);
  if (!claim) notFound();
  const existing = await one<{ id: string }>("select id from rekodi.checks where claim_id = $1 order by created_at limit 1", [id]);
  if (existing) redirect(`/desk/checks/${existing.id}`);
  const [ai, media, hits] = await Promise.all([
    one<{ reading: Reading; created_at: Date }>("select reading, created_at from rekodi.readings where claim_id = $1 order by created_at desc limit 1", [id]),
    rows<MediaRow>("select distinct m.id, m.kind, m.text, m.bytes is not null as available from rekodi.claim_askers a join rekodi.media m on m.id = a.media_id where a.claim_id = $1", [id]),
    searchRecord(claim.text, { limit: 8 }),
  ]);
  return (
    <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
      <div>
        <h1 className="text-3xl leading-tight font-bold">{claim.text}</h1>
        <p className="mt-2 text-soft">{claim.submissions} {claim.submissions === 1 ? "person" : "people"}, first seen {day(claim.first_seen_at)}{claim.viral && ", forwarded many times"}</p>
        {claim.status === "declined" && <p className="mt-4 rounded-md bg-wash p-4">Declined: {claim.decline_reason}</p>}
        <DeskMedia items={media} />
        {ai && (
          <section className="mt-10 rounded-lg bg-wash p-5">
            <h2 className="text-xl">What the AI told people</h2>
            <p className="mt-1 text-soft">Written {day(ai.created_at)}. Check it yourself before you use any of it.</p>
            <p className="mt-4 font-bold">{headline(ai.reading).en}</p>
            <p className="mt-2">{ai.reading.answer.en}</p>
            {ai.reading.context.en && <p className="mt-2"><strong>Context:</strong> {ai.reading.context.en}</p>}
            {ai.reading.missing.en && <p className="mt-2"><strong>Not found:</strong> {ai.reading.missing.en}</p>}
            <ul className="mt-4 space-y-3">
              {ai.reading.evidence.map((e) => (
                <li key={e.quote}><span className="font-record text-lg">“{e.quote}”</span><br />
                  <a className="link" href={pageLink(e.url, e.page)} rel="noopener">{[e.speaker, e.title, e.page && `page ${e.page}`].filter(Boolean).join(", ")}</a></li>
              ))}
            </ul>
          </section>
        )}
        <h2 className="mt-10 mb-4 text-xl">In the archive</h2>
        {hits.map((h, i) => <Quote key={i} hit={h} terms={contentTerms(claim.text)} />)}
        {hits.length === 0 && <p className="text-soft">Nothing close in the archive. Look for the source and add it under Archive.</p>}
      </div>
      <div className="space-y-10">
        <section><h2 className="mb-3 text-xl">Check it</h2>
          <ActionForm action={startCheck} submit="Start a check" className="space-y-3"><input type="hidden" name="claimId" value={id} />
            <label className="block">State the claim neutrally, in one sentence<textarea name="text" className="field mt-1.5" rows={4} defaultValue={claim.text.slice(0, 500)} required /></label></ActionForm></section>
        <section><h2 className="mb-3 text-xl">Decline it</h2>
          <ActionForm action={declineClaim} submit="Decline" quiet className="space-y-3"><input type="hidden" name="claimId" value={id} />
            <label className="block">Why<input name="reason" className="field mt-1.5" placeholder="For example: a matter of opinion" required /></label></ActionForm></section>
      </div>
    </div>
  );
}
