import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { attachFromPage } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { PageScan } from "@/components/scan";
import { day } from "@/components/ui";
import { currentStaff } from "@/lib/auth";
import { pageLink } from "@/lib/core/verdicts";
import { one } from "@/lib/db";
import { scan } from "@/lib/page-view";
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
  const find = typeof query.find === "string" ? query.find.slice(0, 600) : "";
  const picture = await scan(id, page, find);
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
    <div className="grid gap-x-14 gap-y-8 pt-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="lg:sticky lg:top-8 lg:self-start">
        <h1 className="text-3xl leading-tight font-bold">{doc.title}</h1>
        <p className="mt-2 text-soft">{doc.publisher}</p>
        <a className="btn mt-5" href={pageLink(doc.url, page)} rel="noopener">Official PDF, page {page}</a>
        <details className="mt-5 text-[0.95rem] text-soft">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-ink">How to prove this copy is real</summary>
          <p>We saved it on {day(doc.fetched_at)}. Download the official PDF and compute its SHA-256. If it matches this, the file has not changed:</p>
          <p className="mt-2 font-mono text-xs break-all">{doc.sha256}</p>
        </details>
      </div>
      <div className="min-w-0 max-w-4xl">
        {checkId && (
          <ActionForm action={attachFromPage} submit="Attach quote" className="mb-8 space-y-3 rounded-lg border-2 border-ink p-4">
            <input type="hidden" name="checkId" value={checkId} /><input type="hidden" name="documentId" value={id} /><input type="hidden" name="page" value={page} />
            <label className="block font-semibold" htmlFor="quote">Attach a quote from this page</label>
            <textarea id="quote" name="quote" required rows={3} className="field font-record" placeholder="Copy the exact words from the text of this page" />
            <input name="speaker" className="field" placeholder="Who said it (optional)" aria-label="Who said it" />
          </ActionForm>
        )}
        {pager}
        {find && (
          <blockquote className="mt-6 border-l-[6px] border-[#ffe45c] pl-5 font-record text-xl leading-relaxed sm:hidden">“{find}”</blockquote>
        )}
        {picture && (
          <a href={picture.src} className="mt-6 block" title="Open the page picture on its own">
            <PageScan {...picture} eager alt={`Page ${page} as printed. Its words are below.`} />
          </a>
        )}
        <details className="mt-6 border-y border-line" open={!picture || !!checkId}>
          <summary className="flex min-h-12 cursor-pointer items-center font-semibold">Text of this page</summary>
          <div className="pb-6 font-record text-lg leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{text.trim() || "This page has no readable text. Open the official PDF."}</div>
        </details>
        <div className="mt-6">{pager}</div>
      </div>
    </div>
  );
}
