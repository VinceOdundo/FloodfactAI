import { Busy, pageImage } from "@/lib/page-view";
import { getDoc } from "@/lib/site";

export async function GET(_: Request, { params }: RouteContext<"/record/[id]/image/[page]">) {
  const { id, page } = await params;
  const doc = await getDoc(id);
  const n = Number(page);
  if (!doc || !Number.isInteger(n) || n < 1 || n > doc.page_count) return new Response("Not found", { status: 404 });
  try {
    return new Response(new Uint8Array(await pageImage(doc.id, n)), {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch (err) {
    if (err instanceof Busy) return new Response("Busy", { status: 503, headers: { "Retry-After": "5" } });
    console.error("Could not draw page", doc.id, n, err);
    return new Response("Could not draw this page", { status: 500 });
  }
}
