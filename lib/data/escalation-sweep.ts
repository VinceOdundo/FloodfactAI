import "server-only";
import { isEscalationBreached } from "@/lib/core/escalation-sla";
import { writeAuditEvent } from "@/lib/data/audit";
import { createEscalation, updateReportStatus } from "@/lib/data/reports";
import { createServiceClient } from "@/lib/supabase/service";

/** A healthy pipeline run takes seconds. Anything older than this crashed part-way. */
const STUCK_AFTER_MINUTES = 10;

export interface SweepResult {
  openTotal: number;
  breachedTotal: number;
  newlyFlagged: number;
  rescued: number;
}

/**
 * Two safety nets, run on a schedule and from the admin dashboard:
 * 1. Reports whose automatic processing died are handed to a person.
 * 2. Escalations left open too long are recorded once in the audit trail.
 */
export async function runEscalationSweep(actorId: string): Promise<SweepResult> {
  const supabase = createServiceClient();

  const cutoff = new Date(Date.now() - STUCK_AFTER_MINUTES * 60_000).toISOString();
  const { data: stuck, error: stuckError } = await supabase
    .from("reports")
    .select("id")
    .in("status", ["pending", "processing"])
    .lt("created_at", cutoff)
    .limit(100);
  if (stuckError) throw new Error(stuckError.message);
  for (const report of stuck ?? []) {
    await createEscalation(report.id, null, "Automatic processing did not finish. Needs a person to review it.");
    await updateReportStatus(report.id, "escalated");
  }

  const { data: open, error } = await supabase.from("escalations").select("id, created_at").neq("status", "resolved");
  if (error) throw new Error(error.message);
  const breached = (open ?? []).filter((e) => isEscalationBreached(e.created_at));

  let newlyFlagged = 0;
  for (const escalation of breached) {
    const { data: existing } = await supabase
      .from("audit_events")
      .select("id")
      .eq("entity_type", "escalation")
      .eq("entity_id", escalation.id)
      .eq("action", "escalation_sla_breached")
      .limit(1);
    if (existing && existing.length > 0) continue;
    await writeAuditEvent({
      actorType: "system",
      actorId,
      action: "escalation_sla_breached",
      entityType: "escalation",
      entityId: escalation.id,
      payload: { createdAt: escalation.created_at },
    });
    newlyFlagged++;
  }

  return { openTotal: open?.length ?? 0, breachedTotal: breached.length, newlyFlagged, rescued: stuck?.length ?? 0 };
}
