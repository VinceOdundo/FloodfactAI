import type { Metadata } from "next";
import { archiveDocument } from "@/app/desk/actions";
import { ActionForm } from "@/components/action-form";
import { day } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { sources } from "@/lib/record";

export const metadata: Metadata = { title: "Archive" };
export const maxDuration = 120;

export default async function Archive() {
  await requireStaff();
  const list = await sources();
  return (
    <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
      <section>
        <h1 className="text-3xl font-bold">Sources</h1>
        <p className="mt-1 mb-4 text-soft">Hansard is collected automatically. Add other documents one at a time.</p>
        <ul>{list.map((s) => (
          <li key={s.id} className="border-t border-line py-4"><p className="font-semibold">{s.publisher}</p><p className="mt-1 text-soft">{s.proves}</p>
            <p className="mt-1.5 text-[0.95rem] text-soft">{s.documents} {s.documents === 1 ? "document" : "documents"}{s.latest && `, latest ${day(s.latest)}`}. <a className="link" href={s.url} rel="noopener">{s.hosts[0]}</a></p>
            {s.licence_note && <p className="mt-1.5 text-[0.95rem] text-soft">{s.licence_note}</p>}</li>
        ))}</ul>
      </section>
      <section>
        <h2 className="mb-4 text-xl">Add an official PDF</h2>
        <ActionForm action={archiveDocument} submit="Save to the archive" className="space-y-4 [&_label]:block [&_label]:font-medium">
          <label>Address of the PDF<input name="url" type="url" required className="field mt-1.5 font-normal" placeholder="https://cob.go.ke/…pdf" /></label>
          <label>Title<input name="title" required className="field mt-1.5 font-normal" placeholder="County budget report, first quarter 2026/27" /></label>
          <label>Date of the document<input name="date" type="date" className="field mt-1.5 font-normal" /></label>
        </ActionForm>
      </section>
    </div>
  );
}
