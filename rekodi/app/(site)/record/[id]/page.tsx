import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { attachFromPage } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { day } from "@/components/ui";
import { currentStaff } from "@/lib/auth";
import { pageLink } from "@/lib/core/verdicts";
import { one } from "@/lib/db";
import { getDoc } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/record/[id]">): Promise<Metadata> {
  return { title: (await getDoc((await params).id))?.title };
}

export default async function Document({ params, searchParams }: PageProps<"/record/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const doc = await getDoc(id);
  if (!doc) notFound();
  const page = Math.min(Math.max(1, Math.trunc(Number(query.page)) || 1), doc.page_count);
  const text = (await one<{ text: string }>("select text from rekodi.document_pages where document_id = $1 and page = $2", [id, page]))?.text ?? "";
  const checkId = typeof query.check === "string" && /^[0-9a-f-]{36}$/.test(query.check) && (await currentStaff()) ? query.check : null;
  const to = (n: number) => `/record/${id}?page=${n}${checkId ? `&check=${checkId}` : ""}`;
  const pager = (
    <nav aria-label="Pages" className="flex items-center gap-3">
      {page > 1 ? <Link className="btn-quiet" href={to(page - 1)}>Previous</Link> : <span className="btn-quiet opacity-40">Previous</span>}
      <span className="tabular-nums">{page} of {doc.page_count}</span>
      {page < doc.page_count ? <Link className="btn-quiet" href={to(page + 1)}>Next</Link> : <span className="btn-quiet opacity-40">Next</span>}
    </nav>
  );
  return (
    <div className="grid gap-10 pt-10 lg:grid-cols-[17rem_1fr] lg:gap-14">
      <div>
        <h1 className="text-2xl leading-snug">{doc.title}</h1>
        <p className="mt-2 text-soft">{doc.publisher}</p>
        <a className="btn-quiet mt-5" href={pageLink(doc.url, page)} rel="noopener">Official PDF, page {page}</a>
        <p className="mt-6 text-[0.95rem] text-soft">Our copy was saved on {day(doc.fetched_at)}. Its fingerprint proves it has not changed since:</p>
        <p className="mt-1 font-mono text-xs break-all text-soft">{doc.sha256}</p>
      </div>
      <div>
        {checkId && (
          <ActionForm action={attachFromPage} submit="Attach quote" className="mb-8 space-y-3 rounded-md border border-ink/25 bg-wash p-4">
            <input type="hidden" name="checkId" value={checkId} /><input type="hidden" name="documentId" value={id} /><input type="hidden" name="page" value={page} />
            <label className="block font-semibold" htmlFor="quote">Attach a quote from this page</label>
            <textarea id="quote" name="quote" required rows={3} className="field font-record" placeholder="Copy the exact words from below" />
            <input name="speaker" className="field" placeholder="Who said it (optional)" aria-label="Who said it" />
          </ActionForm>
        )}
        {pager}
        <div className="my-6 border-y border-line py-6 font-record text-lg leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{text.trim() || "This page has no readable text. Open the official PDF."}</div>
        {pager}
      </div>
    </div>
  );
}
