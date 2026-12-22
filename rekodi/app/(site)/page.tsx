import Link from "next/link";
import { Chat } from "@/components/chat";
import { PageScan } from "@/components/scan";
import { day, VerdictLabel } from "@/components/ui";
import { env } from "@/lib/env";
import { sources } from "@/lib/record";
import { archiveSize, EXAMPLES, latestChecks, latestDocs } from "@/lib/site";

export const dynamic = "force-dynamic";

/** A real page. It is a committee recommendation, not one politician's words, so the home page takes no side. */
const SHOWN = {
  src: "/hansard-page.webp",
  ratio: 0.7071,
  boxes: [{ left: 47.6, top: 43.01, width: 40.52, height: 1.71 }, { left: 16.6, top: 44.65, width: 71.53, height: 1.71 }, { left: 16.6, top: 46.29, width: 33.08, height: 1.71 }],
  url: "https://parliament.go.ke/sites/default/files/2026-12/The%20Hansard%20-%20Wednesday%2C%202%20December%202026%20%28A%29.pdf#page=48",
};

export default async function Home() {
  const [checks, docs, all, size] = await Promise.all([latestChecks(5), latestDocs(6), sources(), archiveSize()]);
  return (
    <>
      <h1 className="display pt-12 text-[clamp(2.75rem,7.4vw,6.75rem)] sm:pt-16">
        They said it. See <br className="hidden sm:block" />what <span className="box-decoration-clone bg-[#ffe45c] px-[0.12em]">the record</span> says.
      </h1>
      <section className="mt-10 grid gap-x-14 gap-y-12 pb-20 sm:mt-14 lg:grid-cols-[minmax(0,29rem)_minmax(0,1fr)]">
        <div>
          <p className="mb-6 text-xl leading-relaxed">Send a political claim. Get a published check, or Parliament&apos;s own words with the page.</p>
          <Chat examples={EXAMPLES} />
          <p className="mt-4 text-soft">Works in English and Kiswahili.{env.WHATSAPP_NUMBER && <> <a className="link" href={`https://wa.me/${env.WHATSAPP_NUMBER}`}>Use it on WhatsApp</a></>}</p>
        </div>
        <figure className="flex flex-col">
          {/* On a phone the printed margins are cut off, so the words stay large enough to read. */}
          <div className="relative -mr-5 h-[24rem] overflow-hidden border-y border-l border-ink/25 sm:-mr-8 sm:h-[34rem] lg:h-auto lg:grow lg:-mr-[max(2rem,50vw-38rem)]">
            <div className="absolute -top-[42%] -left-[18%] w-[132%] sm:-top-[34%] lg:-top-[23rem] sm:-left-[8%] sm:w-[112%] lg:min-w-[54rem]">
              <PageScan src={SHOWN.src} ratio={SHOWN.ratio} boxes={SHOWN.boxes} eager alt="A printed page of Hansard. One recommendation is marked: adopt a framework for paying Primary Healthcare Fund claims on a fixed schedule." />
            </div>
          </div>
          <figcaption className="mt-3 text-[0.95rem] text-soft">
            National Assembly Hansard, 2 December 2026, morning, page 48. <a className="link" href={SHOWN.url} rel="noopener">Official PDF</a>
          </figcaption>
        </figure>
      </section>

      {size.pages > 0 && (
        <section className="on-ink relative left-1/2 w-screen -translate-x-1/2 bg-ink text-white">
          <div className="wrap py-16 sm:py-24">
            <h2 className="display text-4xl sm:text-6xl">Search {size.pages.toLocaleString("en-KE")} pages of the record</h2>
            <form action="/record" role="search" className="mt-8 flex max-w-4xl flex-col gap-3 sm:flex-row">
              <input type="search" name="q" required aria-label="Search official documents" placeholder="A name, place, Bill or amount" className="min-h-16 grow border-b-2 border-white bg-transparent text-xl text-white outline-offset-4 placeholder:text-white/70 sm:text-2xl" />
              <button className="min-h-14 rounded-md bg-[#ffe45c] px-8 text-lg font-bold text-ink hover:bg-white">Search</button>
            </form>
            <p className="mt-6 text-white/80">{size.documents} official {size.documents === 1 ? "document" : "documents"} so far, saved page by page.</p>
          </div>
        </section>
      )}

      <section className="grid gap-x-16 gap-y-14 pt-20 lg:grid-cols-2">
        <div>
          <h2 className="rule-top pt-4 text-3xl font-bold">Latest checks</h2>
          {checks.length === 0 ? (
            <p className="mt-4 max-w-md text-lg leading-relaxed text-soft">Nothing published yet. A check goes out only after two editors approve it.</p>
          ) : (
            <ul className="mt-3">
              {checks.map((c) => (
                <li key={c.check_id} className="border-b border-line">
                  <Link href={`/checks/${c.slug}`} className="group block py-5">
                    <VerdictLabel verdict={c.verdict} />
                    <span className="mt-1.5 block text-xl leading-snug font-semibold group-hover:underline">{c.claim_text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="link mt-4 inline-flex min-h-11 items-center" href="/checks">All published checks</Link>
        </div>
        <div>
          <h2 className="rule-top pt-4 text-3xl font-bold">New in the record</h2>
          <ul className="mt-3">
            {docs.map((d) => (
              <li key={d.id} className="border-b border-line">
                <Link href={`/record/${d.id}`} className="group flex items-baseline justify-between gap-4 py-3.5 text-lg">
                  <span className="group-hover:underline">{d.title}</span>
                  <span className="shrink-0 text-base text-soft tabular-nums">{d.page_count} pages</span>
                </Link>
              </li>
            ))}
            {docs.length === 0 && <li className="text-soft">The archive is empty. Run the Hansard import to fill it.</li>}
          </ul>
          <Link className="link mt-4 inline-flex min-h-11 items-center" href="/record">All documents</Link>
        </div>
      </section>

      <section className="mt-24 grid gap-x-16 gap-y-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
        <h2 className="display text-4xl sm:text-6xl">AI can answer. Only people can give a verdict.</h2>
        <p className="text-lg leading-relaxed text-soft">An answer written by AI says so, and every quote in it is checked word for word against its source. A published verdict needs two editors who did not write it. <Link className="link" href="/methodology">How we check</Link></p>
      </section>

      <section className="mt-24">
        <h2 className="rule-top pt-4 text-3xl font-bold">What counts as evidence</h2>
        <p className="mt-2 max-w-2xl text-lg text-soft">Every verdict rests on at least one official document. Each source proves some things and not others.</p>
        <dl className="mt-6">
          {all.map((s) => (
            <div key={s.id} className="grid gap-1 border-t border-line py-5 sm:grid-cols-[18rem_1fr_12rem] sm:gap-8">
              <dt className="text-lg leading-snug font-semibold">{s.publisher}</dt>
              <dd className="leading-relaxed text-soft">{s.proves}</dd>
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
