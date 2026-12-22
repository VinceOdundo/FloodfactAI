import type { Metadata } from "next";
import Link from "next/link";
import { day, Empty, PageTitle } from "@/components/ui";
import { rows } from "@/lib/db";

export const metadata: Metadata = { title: "Corrections" };
export const dynamic = "force-dynamic";

export default async function Corrections() {
  const list = await rows<{ id: number; slug: string; claim_text: string; correction_note: string; published_at: Date }>(
    "select id, slug, claim_text, correction_note, published_at from rekodi.publications where correction_note is not null order by id desc limit 200");
  return (
    <>
      <PageTitle title="Corrections">When we get something wrong, we say so here, keep the old version visible, and message everyone who received it on WhatsApp.</PageTitle>
      {list.length === 0 ? <Empty title="No corrections so far">Seen a mistake? <Link className="link" href="/try">Tell us</Link> and ask to talk to a person.</Empty> : (
        <ul className="border-b border-line">{list.map((c) => (
          <li key={c.id} className="border-t border-line py-6"><p className="text-[0.95rem] text-soft">{day(c.published_at)}</p>
            <Link className="mt-1 block text-lg font-semibold hover:underline" href={`/checks/${c.slug}`}>{c.claim_text}</Link><p className="mt-2 max-w-2xl">{c.correction_note}</p></li>
        ))}</ul>
      )}
    </>
  );
}
