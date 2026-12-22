import { CircleSlash, Eye, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ClassificationLabel } from "@/lib/data/queries/admin";

const STYLES: Record<ClassificationLabel, { label: string; icon: typeof Eye; className: string }> = {
  verified_warning: { label: "Verified Warning", icon: TriangleAlert, className: "text-verified" },
  elevated_risk: { label: "Elevated Risk", icon: Eye, className: "text-elevated" },
  false_information: { label: "False Information", icon: CircleSlash, className: "text-false-info" },
};

/** Icon, word and colour together, so the verdict never depends on colour alone. */
export function ClassificationBadge({ classification, className }: { classification: ClassificationLabel; className?: string }) {
  const { label, icon: Icon, className: tone } = STYLES[classification];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[0.95rem] font-semibold whitespace-nowrap", tone, className)}>
      <Icon aria-hidden className="size-4.5 shrink-0" strokeWidth={2.25} />
      {label}
    </span>
  );
}
