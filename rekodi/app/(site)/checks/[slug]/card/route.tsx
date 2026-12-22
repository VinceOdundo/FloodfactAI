import { ImageResponse } from "next/og";
import { VERDICT, type LiveCheck } from "@/lib/core/verdicts";
import { one } from "@/lib/db";

/** The picture that travels on WhatsApp. The verdict is part of the image, so a cropped screenshot still carries it. */
export async function GET(_: Request, { params }: RouteContext<"/checks/[slug]/card">) {
  const c = await one<LiveCheck>("select * from rekodi.live_checks where slug = $1", [(await params).slug]);
  if (!c) return new Response("Not found", { status: 404 });
  const v = VERDICT[c.verdict];
  const claim = c.claim_text.length > 170 ? `${c.claim_text.slice(0, 167)}…` : c.claim_text;
  const e = c.evidence[0];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#fff", color: "#14171c", padding: 64 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, color: "#4c535e" }}>Claim / Dai</div>
          <div style={{ display: "flex", fontSize: claim.length > 90 ? 44 : 56, lineHeight: 1.2, marginTop: 12 }}>{claim}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignSelf: "flex-start", background: "#14171c", color: "#fff", fontSize: 54, padding: "14px 28px" }}>{v.en === v.sw ? v.en : `${v.en} / ${v.sw}`}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 32, fontSize: 26, color: "#4c535e" }}>
            <div style={{ display: "flex", maxWidth: 800 }}>{e ? `Source: ${e.title}${e.page ? `, page ${e.page}` : ""}` : ""}</div>
            <div style={{ display: "flex", fontSize: 34, color: "#14171c" }}>Rekodi</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=300" } }
  );
}
