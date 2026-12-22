import type { Metadata } from "next";
import Link from "next/link";
import { day, Empty, PageTitle, VerdictLabel } from "@/components/ui";
import { latestChecks } from "@/lib/site";

export const metadata: Metadata = { title: "Published checks" };

export default async function Checks({ searchParams }: PageProps<"/checks">) {
  const q = String((await searchParams).q ?? "").trim().slice(0, 200);
  const checks = await latestChecks(100, q);
  return (
    <>
      <PageTitle title="Published checks">Each one was approved by two editors who did not write it, and quotes an official document.</PageTitle>
      <form className="mb-8 flex max-w-xl gap-2" role="search">
        <input className="field" type="search" name="q" defaultValue={q} aria-label="Search published checks" placeholder="Search checks" />
        <button className="btn-quiet">Search</button>
      </form>
      {checks.length === 0 ? (
        <Empty title={q ? `No published check mentions “${q}”` : "Nothing published yet"}>
          <Link className="link" href={q ? `/record?q=${encodeURIComponent(q)}` : "/try"}>{q ? "Search the official record instead" : "Send us a claim to check"}</Link>
        </Empty>
      ) : (
        <ul className="rule-top border-b border-b-line">
          {checks.map((c) => (
            <li key={c.check_id} className="border-b border-line last:border-0">
              <Link href={`/checks/${c.slug}`} className="group grid gap-2 py-6 sm:grid-cols-[13rem_1fr_7rem] sm:gap-6">
                <VerdictLabel verdict={c.verdict} />
                <span><span className="block text-xl leading-snug font-semibold group-hover:underline">{c.claim_text}</span><span className="mt-2 block text-soft">{c.summary_en}</span></span>
                <span className="text-[0.95rem] text-soft sm:text-right">{day(c.published_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
