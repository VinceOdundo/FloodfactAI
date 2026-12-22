import "server-only";
import { isDemoMode } from "@/lib/config/env";
import { resolveMessageLanguage } from "@/lib/core/alert-templates";
import { sendUnderReviewAcknowledgement } from "@/lib/data/alerts";
import { writeAuditEvent } from "@/lib/data/audit";
import { getPilotAreaById, resolvePilotArea } from "@/lib/data/pilot-areas";
import {
  createEscalation,
  getReportById,
  getReporterContact,
  updateReportPilotArea,
  updateReportStatus,
} from "@/lib/data/reports";
import type { GeoPoint } from "@/lib/providers/shared";

/**
 * Photos, voice notes, videos, documents and location pins. Nothing here can
 * read them reliably, so they always go to a person, and the sender is always
 * told so. Never auto-classified: a verdict based only on a caption would
 * ignore the part the resident actually sent.
 */
export async function runHumanReviewIntake(reportId: string, reason: string, point: GeoPoint | null = null): Promise<void> {
  if (isDemoMode()) return;
  const report = await getReportById(reportId);
  if (!report) throw new Error(`Report ${reportId} not found`);

  // Escalate first: if anything below fails, a person still sees the report.
  await createEscalation(reportId, null, reason);
  await updateReportStatus(reportId, "escalated");

  const area = report.pilot_area_id
    ? await getPilotAreaById(report.pilot_area_id)
    : await resolvePilotArea({ freeText: report.raw_text, point });
  if (area && !report.pilot_area_id) await updateReportPilotArea(reportId, area.id);

  const contact = await getReporterContact(reportId);
  const ack = await sendUnderReviewAcknowledgement({
    pilotAreaName: area?.name ?? "your area",
    locationDetail: null,
    reporterChannel: contact?.channel ?? null,
    reporterPhoneE164: contact?.phone ?? null,
    language: resolveMessageLanguage(null),
  });

  await writeAuditEvent({
    actorType: "system",
    actorId: "media-intake",
    action: "under_review_acknowledgement",
    entityType: "report",
    entityId: reportId,
    payload: { reason, sent: ack?.status === "sent", error: ack?.error ?? null },
  });
}
