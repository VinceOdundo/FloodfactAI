import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { safeEqual, sign } from "@/lib/crypto";
import { handle, receive } from "@/lib/engine";
import { env } from "@/lib/env";
import { overLimit } from "@/lib/jobs";
import { MAX_MEDIA_BYTES, mediaKind, storeMedia } from "@/lib/media";
import { callerKey } from "@/lib/request";

export const maxDuration = 300; // an AI answer can take two minutes
const COOKIE = "rekodi_id";
const fail = (error: string, status: number) => Response.json({ error }, { status });

async function visitor(): Promise<string> {
  const jar = await cookies();
  const [id = "", mac = ""] = (jar.get(COOKIE)?.value ?? "").split(".");
  if (id && safeEqual(mac, sign(id))) return id;
  const fresh = randomUUID();
  jar.set(COOKIE, `${fresh}.${sign(fresh)}`, { httpOnly: true, sameSite: "lax", secure: env.APP_URL.startsWith("https://"), path: "/", maxAge: 60 * 60 * 24 * 30 });
  return fresh;
}

export async function POST(req: Request) {
  // Browsers send this header; anything from another site is refused.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail("Please use our website", 403);
  if (Number(req.headers.get("content-length") ?? Infinity) > MAX_MEDIA_BYTES + 100_000) return fail("That file is over 20 MB. Send a shorter clip or a screenshot.", 413);
  if (await overLimit(`web:${callerKey(req.headers)}`, 120)) return fail("Too many messages from your network. Try again in an hour.", 429);

  const form = await req.formData().catch(() => null);
  if (!form) return fail("We could not read that message", 400);
  const text = String(form.get("text") ?? "").trim().slice(0, 6000);
  const button = String(form.get("button") ?? "").slice(0, 100);
  const file = form.get("file");
  const base = { id: `web:${randomUUID()}`, mediaId: null, forwarded: false, viral: false };

  let messageId: string | null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_MEDIA_BYTES) return fail("That file is over 20 MB. Send a shorter clip or a screenshot.", 413);
    const kind = mediaKind(file.type);
    if (!kind || kind === "document") return fail("We can open pictures, voice notes and videos. Send one of those, or type the claim.", 415);
    const stored = await storeMedia(Buffer.from(await file.arrayBuffer()), file.type);
    messageId = await receive("web", await visitor(), { ...base, kind, body: text || null }, stored.id);
  } else if (button || text) {
    messageId = await receive("web", await visitor(), { ...base, kind: button ? "button" : "text", body: button || text });
  } else {
    return fail("Type a claim or add a file", 400);
  }
  return Response.json({ replies: await handle(messageId!) });
}
