import { ComparisonBarChart, TargetBarChart } from "@/components/admin/charts";
import { PageHead } from "@/components/admin/page-head";
import { getPilotMetrics, type PilotMetricRow } from "@/lib/data/queries/admin";

const pct = (v: number | null) => (v === null ? "No data" : `${v}%`);
const ROWS: Array<[string, (m: PilotMetricRow) => string | number]> = [
  ["Reports received", (m) => m.reportsTotal],
  ["Judged false", (m) => pct(m.falseInformationRatePct)],
  ["Average time to a verdict", (m) => (m.avgVerificationSeconds ? `${Math.round(m.avgVerificationSeconds)} seconds` : "No data")],
  ["Alerts sent", (m) => m.alertsTotal],
  ["Alerts sent within 30 minutes", (m) => pct(m.alertsWithin30MinPct)],
  ["Ambassadors active", (m) => m.ambassadorsActive],
  ["Ambassadors trained", (m) => pct(m.ambassadorsTrainedPct)],
  ["Households reached", (m) => m.householdsReachedTotal],
];

export default async function MetricsPage() {
  const metrics = await getPilotMetrics();
  if (metrics.length === 0) return <PageHead title="Pilot results">No active pilot wards yet.</PageHead>;
  const bars = (key: "alertsWithin30MinPct" | "ambassadorsTrainedPct") =>
    metrics.filter((m) => m[key] !== null).map((m) => ({ label: m.pilotAreaName, value: m[key]! }));

  return (
    <>
      <PageHead title="Pilot results">Counted from recorded reports, alerts and ambassador logs each time this page opens.</PageHead>
      <div className="grid gap-x-12 gap-y-10 border-t border-foreground/25 pt-7 lg:grid-cols-3">
        <TargetBarChart title="Alerts sent within 30 minutes" target={80} data={bars("alertsWithin30MinPct")} />
        <TargetBarChart title="Ambassadors trained" target={100} data={bars("ambassadorsTrainedPct")} />
        <ComparisonBarChart title="Households reached" data={metrics.map((m) => ({ label: m.pilotAreaName, value: m.householdsReachedTotal }))} />
      </div>
      <div className="mt-12 overflow-x-auto">
        <table className="w-full min-w-[20rem] text-left text-[0.95rem] sm:text-base">
          <caption className="pb-3 text-left text-xl font-semibold">Every figure by ward</caption>
          <thead><tr className="border-y border-foreground/25"><th className="py-3 font-semibold">Measure</th>{metrics.map((m) => <th key={m.pilotAreaId} className="py-3 pl-3 sm:pl-6 text-right font-semibold">{m.pilotAreaName}</th>)}</tr></thead>
          <tbody>
            {ROWS.map(([label, value]) => (
              <tr key={label} className="border-b border-border"><th scope="row" className="py-3 font-normal">{label}</th>{metrics.map((m) => <td key={m.pilotAreaId} className="py-3 pl-3 sm:pl-6 text-right font-semibold tabular-nums">{value(m)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
