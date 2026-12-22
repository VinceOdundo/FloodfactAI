import "server-only";
import sharp from "sharp";
import { getDocumentProxy, renderPageAsImage } from "unpdf";
import { locate, type Box, type Piece } from "@/lib/core/locate";
import { one } from "@/lib/db";

export interface PageLayout { width: number; height: number; pieces: Piece[] }

const bytesOf = async (id: string) =>
  new Uint8Array((await one<{ bytes: Buffer }>("select bytes from rekodi.document_files where document_id = $1", [id]))?.bytes ?? []);

/** Keeps recent results and never runs the same work twice at once. Archived files never change, so nothing goes stale. */
function remember<T>(max: number, work: (id: string, page: number) => Promise<T>) {
  const kept = new Map<string, Promise<T>>();
  return (id: string, page: number): Promise<T> => {
    const key = `${id}:${page}`;
    const value = kept.get(key) ?? work(id, page);
    kept.delete(key);
    kept.set(key, value);
    value.catch(() => kept.delete(key));
    if (kept.size > max) kept.delete(kept.keys().next().value!);
    return value;
  };
}

// Drawing a page takes about half a second of processor time, so pages are drawn one at a time.
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;
export class Busy extends Error {}

export const pageImage = remember(80, (id, page) => {
  if (waiting >= 12) return Promise.reject(new Busy());
  waiting++;
  const job = queue.then(async () => {
    const png = await renderPageAsImage(await bytesOf(id), page, { canvasImport: () => import("@napi-rs/canvas"), width: 1360 });
    return sharp(Buffer.from(png)).flatten({ background: "#fff" }).webp({ quality: 72 }).toBuffer();
  }).finally(() => { waiting--; });
  queue = job.catch(() => undefined);
  return job;
});

export const pageLayout = remember(200, async (id, page): Promise<PageLayout> => {
  const pdf = await getDocumentProxy(await bytesOf(id), { verbosity: 0 });
  try {
    const p = await pdf.getPage(page);
    const [x0, y0, x1, y1] = p.view as [number, number, number, number];
    const { items } = await p.getTextContent();
    return {
      width: x1 - x0,
      height: y1 - y0,
      pieces: items.flatMap((t) => ("str" in t && t.str.trim() ? [{ str: t.str, x: t.transform[4] - x0, y: t.transform[5] - y0, width: t.width, height: Math.abs(t.transform[3]) || t.height }] : [])),
    };
  } finally {
    await pdf.loadingTask.destroy();
  }
});

export interface Scan { src: string; ratio: number; boxes: Box[] }

/** The page as printed, with the quote marked. Null when the file cannot be laid out, and the page then shows text only. */
export async function scan(id: string, page: number, quote = ""): Promise<Scan | null> {
  try {
    const layout = await pageLayout(id, page);
    if (!layout.pieces.length) return null;
    return { src: `/record/${id}/image/${page}`, ratio: layout.width / layout.height, boxes: quote ? locate(layout.pieces, quote, layout) : [] };
  } catch {
    return null;
  }
}
