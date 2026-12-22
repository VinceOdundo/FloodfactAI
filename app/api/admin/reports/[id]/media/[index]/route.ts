import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { parseMediaRef } from "@/lib/core/whatsapp-inbound";
import { getReportDetail } from "@/lib/data/queries/admin";
import { fetchWhatsAppMedia } from "@/lib/providers/whatsapp/media";

/** Streams a resident's attachment to a signed-in admin. It is never given a public URL. */
export async function GET(_request: Request, ctx: RouteContext<"/api/admin/reports/[id]/media/[index]">) {
  const session = await getSession();
  if (session?.role !== "admin") return new NextResponse("Unauthorized", { status: 401 });

  const { id, index } = await ctx.params;
  const report = await getReportDetail(id);
  const ref = report?.mediaUrls[Number(index)];
  const media = ref ? parseMediaRef(ref) : null;
  if (!media) return new NextResponse("Not found", { status: 404 });

  const result = await fetchWhatsAppMedia(media.id);
  if (!result.ok) return new NextResponse(result.error, { status: result.status });
  return new NextResponse(result.bytes, {
    headers: {
      "Content-Type": result.contentType,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
