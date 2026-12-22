import Link from "next/link";
import { formatDistanceToNowStrict } from "date-fns";
import { ClassificationBadge } from "@/components/classification-badge";
import type { ReportListItem } from "@/lib/data/queries/admin";

export const CHANNEL: Record<string, string> = { whatsapp: "WhatsApp", sms: "SMS", web: "Website", ambassador: "Ambassador" };

const STATUS: Record<string, string> = { pending: "Waiting", processing: "Being checked", escalated: "Needs a person", resolved: "Resolved", failed: "Check failed", classified: "Checked" };

/** One line per report: the words, then where, how and when, with the verdict on the right. */
export function ReportRows({ reports }: { reports: ReportListItem[] }) {
  return (
    <ul className="@container border-t border-foreground/25">
      {reports.map((r) => (
        <li key={r.id} className="border-b border-border">
          <Link href={`/admin/reports/${r.id}`} className="group grid gap-x-8 gap-y-2 py-4 @2xl:grid-cols-[minmax(0,1fr)_11rem]">
            <span>
              <span className="line-clamp-2 text-base leading-snug font-medium group-hover:underline">{r.rawText}</span>
              <span className="mt-1 block text-sm text-foreground/75">
                {r.pilotAreaName ?? "Place not known"}, {CHANNEL[r.sourceChannel] ?? r.sourceChannel}, {formatDistanceToNowStrict(new Date(r.createdAt))} ago
              </span>
            </span>
            <span className="@2xl:text-right">
              {r.classification ? <ClassificationBadge classification={r.classification.classification} /> : <span className="text-[0.95rem] font-semibold">{STATUS[r.status] ?? r.status}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
