import { currentStaff } from "@/lib/auth";
import { one } from "@/lib/db";

export async function GET(_: Request, { params }: RouteContext<"/desk/media/[id]">) {
  if (!(await currentStaff())) return new Response("Unauthorized", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const file = await one<{ bytes: Buffer | null; mime: string; kind: string }>("select bytes, mime, kind from rekodi.media where id = $1", [id]);
  if (!file?.bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.mime, // one of a fixed list checked on upload; never HTML or SVG
      "Content-Disposition": file.kind === "document" ? "attachment" : "inline",
      "Cache-Control": "private, no-store",
    },
  });
}
