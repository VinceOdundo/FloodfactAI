import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { PageHead } from "@/components/admin/page-head";
import { ResolveEscalationForm } from "@/components/admin/resolve-escalation-form";
import { isEscalationBreached } from "@/lib/core/escalation-sla";
import { listEscalations } from "@/lib/data/queries/admin";
import { cn } from "@/lib/utils";

export default async function EscalationsPage() {
  const all = await listEscalations();
  const open = all.filter((e) => e.status !== "resolved").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const resolved = all.filter((e) => e.status === "resolved");

  return (
    <div className="max-w-5xl">
      <PageHead title="Needs a person">The rules were not sure about these reports, so they stopped instead of guessing. Longest wait first.</PageHead>
      {open.length === 0 && <p className="border-l-[6px] border-safe bg-surface p-5 text-lg font-semibold">Nothing is waiting.</p>}
      <ul className="space-y-6">
        {open.map((e) => {
          const late = isEscalationBreached(e.createdAt);
          return (
            <li key={e.id} className={cn("grid gap-x-10 gap-y-5 border-l-[6px] bg-surface p-5 sm:p-7 lg:grid-cols-2", late ? "border-verified" : "border-elevated")}>
              <div>
                <p className={cn("font-semibold", late ? "text-verified" : "text-elevated")}>
                  {late ? "Past the time limit. " : ""}Waiting {formatDistanceToNowStrict(new Date(e.createdAt))}
                </p>
                {e.pilotAreaName && <h2 className="mt-1 text-2xl font-semibold">{e.pilotAreaName}</h2>}
                <p className="mt-3 text-lg leading-relaxed">{e.reason}</p>
                <Link href={`/admin/reports/${e.reportId}`} className="text-link mt-2 inline-flex min-h-11 items-center">See the report and its evidence</Link>
              </div>
              <ResolveEscalationForm escalationId={e.id} />
            </li>
          );
        })}
      </ul>
      {resolved.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-semibold">Resolved</h2>
          <ul className="mt-2 border-t border-foreground/25">{resolved.map((e) => <li key={e.id} className="border-b border-border py-3.5 text-foreground/80">{e.reason}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
