import type { Metadata } from "next";
import Link from "next/link";
import { day, Empty, PageTitle, Quote } from "@/components/ui";
import { contentTerms } from "@/lib/core/text";
import { searchRecord } from "@/lib/record";
import { latestDocs } from "@/lib/site";

export const metadata: Metadata = { title: "Search the record" };

export default async function Record({ searchParams }: PageProps<"/record">) {
  const q = String((await searchParams).q ?? "").trim().slice(0, 300);
  const terms = contentTerms(q);
  const [hits, docs] = await Promise.all([q ? searchRecord(q, { limit: 25 }) : [], q ? [] : latestDocs(60)]);
  return (
    <>
      <PageTitle title="Search the record">The exact words from official documents, with the speaker and the page.</PageTitle>
      <form className="flex max-w-3xl gap-2" role="search">
        <input className="field min-h-14 text-xl" type="search" name="q" defaultValue={q} required aria-label="Search official documents" placeholder="A name, place, Bill or amount" />
        <button className="btn">Search</button>
      </form>
      <div className="mt-10">
        {q && hits.length > 0 && (
          <>
            <p className="pb-5 text-soft">{hits.length === 25 ? "The 25 closest passages" : `${hits.length} ${hits.length === 1 ? "passage" : "passages"}`}. This shows what was said, not whether it was true.</p>
            {hits.map((h, i) => <Quote key={i} hit={h} terms={terms} />)}
          </>
        )}
        {q && hits.length === 0 && (
          <Empty title={`Nothing in the archive mentions “${q}”`}>The archive holds recent documents only, so this does not mean it was never said. Try fewer words, or a surname.</Empty>
        )}
        {!q && (
          <>
            <h2 className="rule-top pt-4 text-2xl font-bold">Documents in the archive</h2>
            <ul className="mt-3">
              {docs.map((d) => (
                <li key={d.id} className="border-t border-line">
                  <Link href={`/record/${d.id}`} className="group flex flex-wrap items-baseline justify-between gap-x-6 py-4 text-lg">
                    <span className="group-hover:underline">{d.title}</span>
                    <span className="text-[0.95rem] text-soft tabular-nums">{d.page_count} pages, saved {day(d.fetched_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
