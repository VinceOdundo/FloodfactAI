import type { Metadata } from "next";
import { Empty, PageTitle } from "@/components/ui";
import { VERDICT, VERDICTS } from "@/lib/core/verdicts";
import { one, rows } from "@/lib/db";

export const metadata: Metadata = { title: "Neutrality report" };
export const dynamic = "force-dynamic";

export default async function Neutrality() {
  const [table, queue] = await Promise.all([
    rows<{ party: string; total: number; counts: Record<string, number> }>(
      `select party, sum(n)::int as total, jsonb_object_agg(verdict, n) as counts from (
         select coalesce(nullif(subject_party, ''), 'No party') as party, verdict, count(*)::int as n from rekodi.live_checks group by 1, 2) t
       group by party order by total desc, party`),
    one<{ asked: number; waiting: number; declined: number }>(
      `select count(*)::int as asked, count(*) filter (where status in ('new','checking'))::int as waiting,
              count(*) filter (where status = 'declined')::int as declined from rekodi.claims`),
  ]);
  return (
    <>
      <PageTitle title="Neutrality report">Who we check, and what we conclude, counted live from every published check. If the numbers lean one way, you should be able to see it.</PageTitle>
      {table.length === 0 ? <Empty title="Nothing to count yet">This table fills in as checks are published.</Empty> : (
        <div className="overflow-x-auto"><table className="w-full min-w-[44rem] text-left tabular-nums">
          <caption className="sr-only">Published checks by the party of the person or group the claim is about</caption>
          <thead className="text-[0.95rem] text-soft"><tr><th scope="col" className="py-3 pr-4 font-medium">Claim is about</th>{VERDICTS.map((v) => <th scope="col" key={v} className="px-3 py-3 text-right font-medium">{VERDICT[v].en}</th>)}<th scope="col" className="py-3 pl-3 text-right font-medium">All</th></tr></thead>
          <tbody>{table.map((r) => (
            <tr key={r.party} className="border-t border-line"><th scope="row" className="py-3 pr-4 font-semibold">{r.party}</th>{VERDICTS.map((v) => <td key={v} className="px-3 py-3 text-right">{r.counts[v] ?? 0}</td>)}<td className="py-3 pl-3 text-right font-semibold">{r.total}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <p className="mt-10 max-w-2xl text-soft">People have asked about {queue!.asked} different {queue!.asked === 1 ? "claim" : "claims"} so far. {queue!.waiting} {queue!.waiting === 1 ? "is" : "are"} waiting and {queue!.declined} {queue!.declined === 1 ? "was" : "were"} declined. We choose what to check by how widely a claim is spreading and how much harm it could do, not by who it helps.</p>
    </>
  );
}
