import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHead } from "@/components/admin/page-head";
import { ReportRows } from "@/components/admin/report-rows";
import { Button } from "@/components/ui/button";
import {
  searchReports,
  listActivePilotAreasForSelect,
  type ClassificationLabel,
} from "@/lib/data/queries/admin";

const STATUSES = ["pending", "processing", "classified", "escalated", "resolved", "failed"] as const;
const STATUS_WORD: Record<(typeof STATUSES)[number], string> = { pending: "Waiting", processing: "Being checked", classified: "Checked", escalated: "Needs a person", resolved: "Resolved", failed: "Check failed" };
const CLASSIFICATIONS: ClassificationLabel[] = ["verified_warning", "elevated_risk", "false_information"];
const PAGE_SIZE = 20;

function buildQuery(params: Record<string, string | undefined>, overrides: Record<string, string | number>) {
  const merged = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, ...overrides })) {
    if (value !== undefined && value !== "") merged.set(key, String(value));
  }
  return `/admin/reports?${merged.toString()}`;
}

export default async function AdminReportsPage(props: PageProps<"/admin/reports">) {
  const sp = await props.searchParams;
  const get = (key: string) => (typeof sp[key] === "string" ? (sp[key] as string) : undefined);

  const filters = {
    status: get("status"),
    classification: get("classification") as ClassificationLabel | undefined,
    pilotAreaId: get("pilotAreaId"),
    from: get("from"),
    to: get("to"),
    q: get("q"),
  };
  const page = Math.max(1, Number(get("page") ?? "1") || 1);

  const [result, pilotAreas] = await Promise.all([
    searchReports({ ...filters, page, pageSize: PAGE_SIZE }),
    listActivePilotAreasForSelect(),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const rawFilters = { status: filters.status, classification: filters.classification, pilotAreaId: filters.pilotAreaId, from: filters.from, to: filters.to, q: filters.q };

  return (
    <div className="space-y-6">
      <PageHead title="Reports">{result.total} report{result.total === 1 ? "" : "s"} from WhatsApp, SMS, the website and ambassadors.</PageHead>

      <form method="get" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-[2fr_1fr_1fr_1.2fr_1fr_1fr_auto_auto]">
        <input
          type="search"
          name="q"
          aria-label="Search report text"
          defaultValue={filters.q ?? ""}
          placeholder="Search text…"
          className="col-span-2 field min-w-0 py-2.5 text-[0.95rem] sm:col-span-4 lg:col-span-1"
        />
        <select
          name="status"
          aria-label="Filter by status"
          defaultValue={filters.status ?? ""}
          className="field min-w-0 py-2.5 text-[0.95rem]"
        >
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_WORD[s]}
            </option>
          ))}
        </select>
        <select
          name="classification"
          aria-label="Filter by classification"
          defaultValue={filters.classification ?? ""}
          className="field min-w-0 py-2.5 text-[0.95rem]"
        >
          <option value="">Any verdict</option>
          {CLASSIFICATIONS.map((c) => (
            <option key={c} value={c}>
              {c.replace("_", " ").replace(/^./, (l) => l.toUpperCase())}
            </option>
          ))}
        </select>
        <select
          name="pilotAreaId"
          aria-label="Filter by pilot area"
          defaultValue={filters.pilotAreaId ?? ""}
          className="field min-w-0 py-2.5 text-[0.95rem]"
        >
          <option value="">Any ward</option>
          {pilotAreas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          name="from"
          aria-label="From date"
          defaultValue={filters.from ?? ""}
          className="field min-w-0 py-2.5 text-[0.95rem]"
        />
        <input
          type="date"
          name="to"
          aria-label="To date"
          defaultValue={filters.to ?? ""}
          className="field min-w-0 py-2.5 text-[0.95rem]"
        />
        <Button type="submit">Filter</Button>
        {Object.values(rawFilters).some(Boolean) && (
          <Link
            href="/admin/reports"
            className="text-link flex min-h-11 items-center justify-center px-2"
          >
            Clear
          </Link>
        )}
      </form>

      {result.items.length ? <ReportRows reports={result.items} /> : <p className="border-y border-border py-12 text-lg">No reports match these filters.</p>}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
        <Link
          href={buildQuery(rawFilters, { page: Math.max(1, page - 1) })}
          aria-disabled={page <= 1}
          className={`inline-flex items-center gap-1 ${page <= 1 ? "pointer-events-none text-foreground/30" : "text-brand-500 hover:underline"}`}
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </Link>
        <span className="text-foreground/50">
          Page {page} of {totalPages}
        </span>
        <Link
          href={buildQuery(rawFilters, { page: Math.min(totalPages, page + 1) })}
          aria-disabled={page >= totalPages}
          className={`inline-flex items-center gap-1 ${page >= totalPages ? "pointer-events-none text-foreground/30" : "text-brand-500 hover:underline"}`}
        >
          Next <ChevronRight className="h-4 w-4" />
        </Link>
        </div>
      )}
    </div>
  );
}
