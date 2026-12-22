import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ConfirmFloodingForm } from "@/components/ambassador/confirm-flooding-form";
import { ClassificationBadge } from "@/components/classification-badge";
import { getCaseDetail } from "@/lib/data/queries/ambassador";

export default async function CaseDetailPage(props: PageProps<"/ambassador/cases/[id]">) {
  const report = await getCaseDetail((await props.params).id);
  if (!report) notFound();
  const when = new Date(report.createdAt).toLocaleString("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });

  return (
    <>
      <Link href="/ambassador" className="text-link inline-flex min-h-11 items-center gap-1.5 text-base"><ArrowLeft aria-hidden className="size-4.5" />All reports</Link>
      <h1 className="mt-3 text-2xl leading-snug font-semibold">{report.rawText}</h1>
      <p className="mt-3 text-base text-foreground/75">{[report.claimedLocationText, when].filter(Boolean).join(", ")}</p>
      {report.classification && (
        <div className="mt-6 border-y border-foreground/25 py-4">
          <ClassificationBadge classification={report.classification.classification} className="text-lg" />
          <p className="mt-2 text-base leading-relaxed">{report.classification.rationaleEn}</p>
        </div>
      )}
      <div className="mt-7"><ConfirmFloodingForm reportId={report.id} /></div>
    </>
  );
}
