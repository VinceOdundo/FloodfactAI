import Link from "next/link";
import { startCheck } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { day, Empty } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { BLOCKER, VERDICT, type Verdict } from "@/lib/core/verdicts";
import { rows } from "@/lib/db";

interface Draft { id: string; claim_text: string; verdict: Verdict | null; author: string; author_id: string; blockers: string[]; live: boolean; reviewed: boolean }

export default async function Queue() {
  const staff = await requireStaff();
  const [claims, drafts] = await Promise.all([
    rows<{ id: string; text: string; submissions: number; viral: boolean; first_seen_at: Date; pictures: number }>(
      `select c.*, (select count(*)::int from rekodi.claim_askers a where a.claim_id = c.id and a.media_id is not null) as pictures
       from rekodi.claims c where status = 'new' order by viral desc, submissions desc, last_seen_at desc limit 100`),
    rows<Draft>(
      `select c.id, c.claim_text, c.verdict, s.name as author, c.author_id, rekodi.publish_blockers(c.id) as blockers,
         exists (select 1 from rekodi.publications p where p.check_id = c.id) as live,
         exists (select 1 from rekodi.reviews r where r.check_id = c.id and r.revision = c.revision and r.reviewer_id = $1) as reviewed
       from rekodi.checks c join rekodi.staff s on s.id = c.author_id
       where not exists (select 1 from rekodi.publications p where p.check_id = c.id and p.revision = c.revision)
       order by c.updated_at desc limit 100`, [staff.id]),
  ]);
  const approvalsOnly = (d: Draft) => d.blockers.every((b) => b === "two_approvals" || b === "senior_approval");
  return (
    <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
      <section>
        <h1 className="text-3xl font-bold">Claims waiting</h1>
        <p className="mt-1 mb-4 text-soft">Widely forwarded first, then by how many people asked.</p>
        {claims.length === 0 ? <Empty title="Nothing waiting">New claims from WhatsApp and the website appear here.</Empty> : (
          <ul>{claims.map((c) => (
            <li key={c.id} className="border-t border-line"><Link href={`/desk/claims/${c.id}`} className="group block py-4">
              <span className="line-clamp-3 text-xl leading-snug font-semibold group-hover:underline">{c.text}</span>
              <span className="mt-1 block text-[0.95rem] text-soft">{c.submissions} {c.submissions === 1 ? "person" : "people"}, first seen {day(c.first_seen_at)}{c.viral && <>, <mark className="px-1 font-semibold text-ink">forwarded many times</mark></>}{c.pictures > 0 && ", with media"}</span>
            </Link></li>
          ))}</ul>
        )}
      </section>
      <section>
        <h2 className="text-3xl font-bold">Being checked</h2>
        <ul className="mt-4">{drafts.map((d) => (
          <li key={d.id} className="border-t border-line"><Link href={`/desk/checks/${d.id}`} className="group block py-4">
            <span className="line-clamp-2 font-medium group-hover:underline">{d.claim_text}</span>
            <span className="mt-1 block text-[0.95rem] text-soft">
              {d.live && "Correction. "}{d.verdict ? `${VERDICT[d.verdict].en}, by ` : "By "}{d.author}.{" "}
              {d.blockers.length === 0 ? <mark className="px-1 font-semibold text-ink">Ready to publish</mark>
                : approvalsOnly(d) ? (staff.role !== "checker" && d.author_id !== staff.id && !d.reviewed ? <mark className="px-1 font-semibold text-ink">Needs your review</mark> : "Waiting for reviews")
                : BLOCKER[d.blockers[0]!]}
            </span></Link></li>
        ))}{drafts.length === 0 && <li className="text-soft">No checks in progress.</li>}</ul>
        <h3 className="mt-10 mb-3 text-lg">Start one without a claim</h3>
        <ActionForm action={startCheck} submit="Start a check" quiet className="space-y-3"><textarea name="text" className="field" rows={2} required aria-label="The claim" placeholder="The claim, in one sentence" /></ActionForm>
      </section>
    </div>
  );
}
