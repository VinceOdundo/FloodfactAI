import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { ChevronRight } from "lucide-react";
import { QuickLogForm } from "@/components/ambassador/quick-log-form";
import { ClassificationBadge } from "@/components/classification-badge";
import { getSession } from "@/lib/auth/session";
import { getAmbassadorQueue } from "@/lib/data/queries/ambassador";

type Report = Awaited<ReturnType<typeof getAmbassadorQueue>>[number];

export default async function AmbassadorQueuePage() {
  const [queue, session] = await Promise.all([getAmbassadorQueue(), getSession()]);
  const waiting = queue.filter((r) => r.status === "escalated");
  const rest = queue.filter((r) => r.status !== "escalated");

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{session?.pilotAreaName ?? "Your ward"}</h1>
      <div className="mt-5"><QuickLogForm /></div>
      {waiting.length > 0 && (
        <section className="mt-9">
          <h2 className="text-xl font-semibold">Go and look</h2>
          <p className="mt-1 text-base text-foreground/80">The system could not decide on {waiting.length === 1 ? "this one" : "these"} without you.</p>
          <ul className="mt-3 space-y-3">{waiting.map((r) => <li key={r.id} className="border-l-[6px] border-elevated bg-surface px-4"><Row report={r} /></li>)}</ul>
        </section>
      )}
      <section className="mt-9">
        <h2 className="text-xl font-semibold">Recent reports in your area</h2>
        {rest.length === 0 ? <p className="mt-2 text-base text-foreground/80">Nothing else right now.</p> : (
          <ul className="mt-3 border-t border-foreground/25">{rest.map((r) => <li key={r.id} className="border-b border-border"><Row report={r} /></li>)}</ul>
        )}
      </section>
    </>
  );
}

function Row({ report }: { report: Report }) {
  return (
    <Link href={`/ambassador/cases/${report.id}`} className="flex items-center gap-3 py-4">
      <span className="min-w-0 flex-1">
        <span className="line-clamp-3 text-lg leading-snug font-medium">{report.rawText}</span>
        <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-foreground/75">
          {report.classification && <ClassificationBadge classification={report.classification.classification} />}
          {formatDistanceToNowStrict(new Date(report.createdAt))} ago
        </span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0 text-foreground/60" />
    </Link>
  );
}
