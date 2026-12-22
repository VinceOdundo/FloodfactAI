import type { Metadata } from "next";
import { answerPerson } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { DeskMedia, type MediaRow } from "@/components/desk-media";
import { Empty } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { rows } from "@/lib/db";

export const metadata: Metadata = { title: "Inbox" };

interface Request { id: string; reason: string; created_at: Date; channel: string; lang: string; can_reply: boolean; media: MediaRow | null; recent: Array<{ who: "in" | "out"; body: string | null; kind: string }> }

export default async function Inbox() {
  await requireStaff();
  const list = await rows<Request>(
    `select r.id, r.reason, r.created_at, c.channel, c.lang, c.channel = 'whatsapp' and c.last_seen_at > now() - interval '24 hours' as can_reply,
       case when d.id is not null then jsonb_build_object('id', d.id, 'kind', d.kind, 'text', d.text, 'available', d.bytes is not null) end as media,
       (select coalesce(jsonb_agg(jsonb_build_object('who', x.direction, 'body', x.body, 'kind', x.kind) order by x.created_at), '[]')
        from (select * from rekodi.messages where contact_id = c.id and kind <> 'button' order by created_at desc limit 5) x) as recent
     from rekodi.human_requests r join rekodi.contacts c on c.id = r.contact_id
     left join rekodi.messages m on m.id = r.message_id left join rekodi.media d on d.id = m.media_id
     where r.status = 'open' order by can_reply desc, r.created_at limit 50`);
  return (
    <>
      <h1 className="text-3xl font-bold">People waiting for a person</h1>
      <p className="mt-1 mb-6 text-soft">You never see who they are. WhatsApp lets us reply for 24 hours after their last message.</p>
      {list.length === 0 && <Empty title="Nobody is waiting" />}
      <ul>{list.map((r) => (
        <li key={r.id} className="grid gap-6 border-t border-line py-7 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
          <div>
            <h2 className="text-lg">{r.reason}</h2>
            <p className="text-[0.95rem] text-soft">{r.created_at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" })}, {r.channel === "web" ? "website" : "WhatsApp"}, {r.lang === "sw" ? "Kiswahili" : "English"}</p>
            {r.media && <DeskMedia items={[r.media]} />}
            <ul className="mt-4 space-y-2">{r.recent.map((m, i) => <li key={i} className={m.who === "in" ? "rounded-md bg-wash px-3.5 py-2.5" : "line-clamp-2 px-3.5 text-[0.95rem] text-soft"}>{m.body ?? `(${m.kind})`}</li>)}</ul>
          </div>
          <ActionForm action={answerPerson} submit={r.can_reply ? "Send or close" : "Close"} quiet={!r.can_reply} className="space-y-3"><input type="hidden" name="requestId" value={r.id} />
            {r.can_reply ? <label className="block">Reply <span className="text-soft">(leave empty to close without one)</span><textarea name="reply" rows={4} maxLength={3000} lang={r.lang} className="field mt-1.5" /></label>
              : <p className="text-soft">{r.channel === "web" ? "Sent from the website, so there is no way to write back." : "The 24-hour window has closed."}</p>}</ActionForm>
        </li>
      ))}</ul>
    </>
  );
}
