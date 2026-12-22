export interface MediaRow { id: string; kind: string; text: string | null; available: boolean }

/** Files people sent. `selected` adds tick boxes that link a file to the check. */
export function DeskMedia({ items, selected, form }: { items: MediaRow[]; selected?: string[]; form?: string }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-6 grid gap-5 sm:grid-cols-2">
      {items.map((m) => (
        <li key={m.id} className="rounded-md border border-line p-3 text-[0.95rem]">
          {!m.available ? <p className="text-soft">File removed after the retention period</p>
            // eslint-disable-next-line @next/next/no-img-element -- private file, served only to staff
            : m.kind === "image" ? <a href={`/desk/media/${m.id}`} target="_blank"><img src={`/desk/media/${m.id}`} alt={m.text || "Picture sent in, no words read"} className="max-h-64 w-full bg-wash object-contain" /></a>
            : m.kind === "video" ? <video src={`/desk/media/${m.id}`} controls className="max-h-64 w-full bg-ink" />
            : m.kind === "audio" ? <audio src={`/desk/media/${m.id}`} controls className="w-full" />
            : <a className="link" href={`/desk/media/${m.id}`}>Download the document</a>}
          {m.text && <p className="mt-2 line-clamp-4 text-soft">Read automatically: “{m.text}”</p>}
          {selected && <label className="mt-2 flex min-h-11 items-center gap-2"><input type="checkbox" name="media" value={m.id} form={form} defaultChecked={selected.includes(m.id)} className="size-4 accent-accent" />Give this verdict to anyone who sends this file</label>}
        </li>
      ))}
    </ul>
  );
}
