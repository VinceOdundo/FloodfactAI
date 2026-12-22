import Link from "next/link";
import { Chat } from "@/components/chat";
import { day, VerdictLabel } from "@/components/ui";
import { env } from "@/lib/env";
import { sources } from "@/lib/record";
import { EXAMPLES, latestChecks, latestDocs } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [checks, docs, all] = await Promise.all([latestChecks(5), latestDocs(6), sources()]);
  return (
    <>
      <section className="grid items-center gap-10 pt-10 pb-16 lg:grid-cols-[1fr_1.05fr] lg:gap-16 lg:pt-16 lg:pb-24">
        <div>
          <h1 className="text-4xl leading-[1.08] sm:text-[3.4rem]">They said it. See what the record says.</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-soft">
            Send a political claim you have seen or heard. You get a published check, or the words from Parliament&apos;s own record, with the page number.
          </p>
          {env.WHATSAPP_NUMBER && <a className="btn mt-7" href={`https://wa.me/${env.WHATSAPP_NUMBER}`}>Use it on WhatsApp</a>}
          <p className="mt-6 max-w-lg text-soft">Works in English and Kiswahili. People decide every verdict, never a machine.</p>
        </div>
        <Chat examples={EXAMPLES} />
      </section>

      <section className="grid gap-12 border-t border-line pt-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="text-2xl">Latest checks</h2>
          {checks.length === 0 ? (
            <p className="mt-4 max-w-md text-soft">
              Nothing published yet. A check goes out only after two editors approve it. Until then, you can search the record yourself.
            </p>
          ) : (
            <ul className="mt-4">
              {checks.map((c) => (
                <li key={c.check_id} className="border-t border-line first:border-0">
                  <Link href={`/checks/${c.slug}`} className="group block py-4">
                    <VerdictLabel verdict={c.verdict} />
                    <span className="mt-1.5 block text-lg leading-snug group-hover:underline">{c.claim_text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="link mt-4 inline-flex min-h-11 items-center" href="/checks">All published checks</Link>
        </div>
        <div>
          <h2 className="text-2xl">New in the record</h2>
          <ul className="mt-4">
            {docs.map((d) => (
              <li key={d.id} className="border-t border-line first:border-0">
                <Link href={`/record/${d.id}`} className="group flex items-baseline justify-between gap-4 py-3.5">
                  <span className="group-hover:underline">{d.title}</span>
                  <span className="shrink-0 text-[0.95rem] text-soft tabular-nums">{d.page_count} pages</span>
                </Link>
              </li>
            ))}
            {docs.length === 0 && <li className="text-soft">The archive is empty. Run the Hansard import to fill it.</li>}
          </ul>
          <Link className="link mt-4 inline-flex min-h-11 items-center" href="/record">Search the record</Link>
        </div>
      </section>

      <section className="mt-16 border-t border-line pt-12">
        <h2 className="text-2xl">What counts as evidence</h2>
        <p className="mt-3 max-w-2xl text-soft">Every published verdict rests on at least one official document. Each source proves some things and not others.</p>
        <dl className="mt-6">
          {all.map((s) => (
            <div key={s.id} className="grid gap-1 border-t border-line py-4 sm:grid-cols-[14rem_1fr_9rem] sm:gap-6">
              <dt className="font-semibold">{s.publisher}</dt>
              <dd className="text-soft">{s.proves}</dd>
              <dd className="text-[0.95rem] text-soft sm:text-right">
                {s.documents ? `${s.documents} archived${s.latest ? `, to ${day(s.latest)}` : ""}` : s.ingest === "link_only" ? "Link only" : "Not archived yet"}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
