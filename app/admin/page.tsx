import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { ArrowRight } from "lucide-react";
import { AdminQuickActions } from "@/components/admin/admin-quick-actions";
import { LiveMap } from "@/components/admin/live-map";
import { PageHead } from "@/components/admin/page-head";
import { ReportRows } from "@/components/admin/report-rows";
import { ClassificationBadge } from "@/components/classification-badge";
import { buttonClass } from "@/components/ui/button";
import { getPilotAreaMapPoints, getPilotMetrics, listEscalations, listReports } from "@/lib/data/queries/admin";
import { getMukuruRain } from "@/lib/data/rain";

export default async function AdminOverviewPage() {
  const [reports, wards, metrics, escalations, rain] = await Promise.all([
    listReports(15), getPilotAreaMapPoints(), getPilotMetrics(), listEscalations(), getMukuruRain(),
  ]);
  const open = escalations.filter((e) => e.status !== "resolved").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const waiting = reports.filter((r) => r.status === "processing" || r.status === "pending").length;
  const alerts = metrics.reduce((s, m) => s + m.alertsTotal, 0);
  const timed = metrics.filter((m) => m.alertsWithin30MinPct !== null && m.alertsTotal > 0);
  const onTime = timed.length
    ? Math.round(timed.reduce((s, m) => s + m.alertsWithin30MinPct! * m.alertsTotal, 0) / timed.reduce((s, m) => s + m.alertsTotal, 0))
    : null;

  return (
    <>
      <PageHead title="Overview" action={<AdminQuickActions />} />

      {open.length > 0 ? (
        <section aria-label="Needs a person" className="flex flex-col gap-5 border-l-[6px] border-verified bg-surface p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-xl font-semibold">{open.length === 1 ? "One report needs your decision" : `${open.length} reports need your decision`}</h2>
            <p className="mt-1.5 max-w-3xl text-base leading-relaxed text-foreground/80">{open[0].reason}</p>
            <p className="mt-1.5 text-sm text-foreground/75">Oldest has waited {formatDistanceToNowStrict(new Date(open[0].createdAt))}</p>
          </div>
          <Link href="/admin/escalations" className={buttonClass("danger", "md", "shrink-0")}>Decide now <ArrowRight aria-hidden className="size-4.5" /></Link>
        </section>
      ) : (
        <p className="border-l-[6px] border-safe bg-surface p-5 text-lg font-semibold">Nothing is waiting for a person.</p>
      )}

      <dl className="mt-7 grid grid-cols-2 border-y border-foreground/25 lg:grid-cols-4">
        <Figure label="Reports received" value={metrics.reduce((s, m) => s + m.reportsTotal, 0)} note={waiting ? `${waiting} still being checked` : "All checked"} />
        <Figure label="Alerts sent" value={alerts} note={onTime === null ? "No delivery times yet" : `${onTime}% within 30 minutes`} />
        <Figure label="Rain, last 24 hours" value={rain ? `${rain.last24.toFixed(1)} mm` : "No reading"} note={rain ? `Live, to ${rain.asOf.slice(11, 16)}` : "Weather service not answering"} />
        <Figure label="Rain, next 24 hours" value={rain ? `${rain.next24.toFixed(1)} mm` : "No forecast"} note={rain ? "Live forecast" : "Weather service not answering"} />
      </dl>

      <div className="mt-9 grid gap-x-8 gap-y-10 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section>
          <SectionHead title="Wards" href="/admin/map" link="Open the map" />
          <div className="isolate h-[24rem] overflow-hidden border border-border"><LiveMap points={wards} compact /></div>
          <ul>
            {wards.map((w) => {
              const m = metrics.find((row) => row.pilotAreaId === w.id);
              return (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-border py-3.5">
                  <div>
                    <Link href={`/admin/reports?pilotAreaId=${w.id}`} className="font-semibold hover:underline">{w.name}</Link>
                    <p className="text-sm text-foreground/75">
                      {count(m?.reportsTotal ?? 0, "report")}, {count(m?.ambassadorsActive ?? 0, "ambassador")}, {w.openEscalations} waiting for a person
                    </p>
                  </div>
                  {w.latestClassification ? <ClassificationBadge classification={w.latestClassification} /> : <span className="text-foreground/75">No verdict yet</span>}
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <SectionHead title="Latest reports" href="/admin/reports" link="All reports" />
          {reports.length ? <ReportRows reports={reports.slice(0, 8)} /> : <p className="border-t border-foreground/25 py-6 text-foreground/75">No reports yet.</p>}
        </section>
      </div>
    </>
  );
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function SectionHead({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-4">
      <h2 className="text-xl font-semibold">{title}</h2>
      <Link href={href} className="text-link flex min-h-11 items-center text-[0.95rem]">{link}</Link>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <div className="border-foreground/15 px-4 py-4 nth-[2n]:border-l nth-[n+3]:border-t lg:nth-[n+2]:border-l lg:nth-[n+3]:border-t-0">
      <dt className="text-[0.95rem] text-foreground/80">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tracking-tight">{value}</dd>
      <dd className="mt-0.5 text-sm text-foreground/75">{note}</dd>
    </div>
  );
}
