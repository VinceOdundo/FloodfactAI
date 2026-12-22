import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ClassificationBadge } from "@/components/classification-badge";
import { RevealContactButton } from "@/components/admin/reveal-contact-button";
import { CHANNEL } from "@/components/admin/report-rows";
import { ReportAttachment } from "@/components/admin/report-attachment";
import { getReportDetail } from "@/lib/data/queries/admin";

const SOURCE: Record<string, string> = {
  open_meteo: "Rain in the last 3 hours, mm", arcgis_flood_risk: "Mapped flood-risk zone", historical_base_rate: "Past flooding here",
  corroboration: "Other nearby reports", ambassador_ground_truth: "Ambassador on the ground", rumor_pattern_similarity: "Match to a known rumour", river_level: "River level",
};
const QUALITY: Record<string, string> = { ok: "Good", degraded: "Partial", unavailable: "Not available" };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });

export default async function ReportDetailPage(props: PageProps<"/admin/reports/[id]">) {
  const { id } = await props.params;
  const report = await getReportDetail(id);
  if (!report) notFound();

  return (
    <article className="max-w-5xl">
      <Link href="/admin/reports" className="text-link inline-flex min-h-11 items-center gap-1.5"><ArrowLeft aria-hidden className="size-4" />All reports</Link>
      <h1 className="mt-3 max-w-4xl text-3xl leading-snug font-semibold tracking-tight">{report.rawText}</h1>
      <p className="mt-3 text-base text-foreground/75">
        {report.pilotAreaName ?? "Place not known"}, {CHANNEL[report.sourceChannel] ?? report.sourceChannel}, {when(report.createdAt)}
      </p>
      {report.mediaUrls.map((ref, i) => (
        <ReportAttachment key={ref} mediaRef={ref} src={`/api/admin/reports/${report.id}/media/${i}`} />
      ))}

      {report.classification && (
        <section aria-label="Verdict" className="mt-8 bg-surface p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ClassificationBadge classification={report.classification.classification} className="text-xl" />
            <span className="text-foreground/80">{Math.round(report.classification.confidence * 100)}% confidence</span>
          </div>
          <p className="mt-3 max-w-3xl text-lg leading-relaxed">{report.classification.rationaleEn}</p>
          {report.classification.insufficientEvidence && (
            <p className="mt-4 border-l-4 border-elevated pl-4 font-medium">There was not enough evidence, so this went to a person instead of being answered automatically.</p>
          )}
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Evidence</h2>
        {report.evidence.length === 0 ? <p className="mt-2 text-foreground/75">None recorded yet.</p> : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-base">
              <thead><tr className="border-y border-foreground/25">{["Source", "Reading", "Quality", "Checked at"].map((h) => <th key={h} className="py-3 pr-6 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {report.evidence.map((e, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="py-3 pr-6">{SOURCE[e.source] ?? e.source.replace(/_/g, " ")}</td>
                    <td className="py-3 pr-6 font-semibold tabular-nums">{e.numericValue ?? "None"}</td>
                    <td className="py-3 pr-6">{QUALITY[e.quality] ?? e.quality}</td>
                    <td className="py-3 text-foreground/75">{when(e.fetchedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {report.alerts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">What was sent</h2>
          <ul className="mt-2 border-t border-foreground/25">
            {report.alerts.map((alert) => (
              <li key={alert.id} className="border-b border-border py-4">
                <p className="max-w-3xl leading-relaxed">{alert.messageEn}</p>
                <p className="mt-2 text-sm text-foreground/75">{alert.deliveries.map((d) => `${CHANNEL[d.channel] ?? d.channel}: ${d.status}`).join(", ") || "Not delivered to anyone yet"}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 border-t border-foreground/25 pt-6">
        <h2 className="text-xl font-semibold">Who reported it</h2>
        <p className="mt-1.5 mb-4 max-w-2xl text-foreground/80">Phone numbers are kept apart from reports. Your name is logged each time you view one.</p>
        <RevealContactButton reportId={report.id} />
      </section>
    </article>
  );
}
