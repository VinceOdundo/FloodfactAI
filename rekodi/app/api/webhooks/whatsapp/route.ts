import { after } from "next/server";
import { parseInbound } from "@/lib/core/whatsapp";
import { safeEqual, validMetaSignature } from "@/lib/crypto";
import { receive } from "@/lib/engine";
import { env } from "@/lib/env";
import { runJobs } from "@/lib/jobs";

export const maxDuration = 300; // an AI answer can take two minutes

/** Meta calls this once when the webhook is set up. */
export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ok = q.get("hub.mode") === "subscribe" && !!env.WHATSAPP_VERIFY_TOKEN && safeEqual(q.get("hub.verify_token") ?? "", env.WHATSAPP_VERIFY_TOKEN);
  return ok ? new Response(q.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } }) : new Response("Forbidden", { status: 403 });
}

/**
 * Save first, answer later. If saving fails we return an error and Meta sends
 * the message again; the unique message id makes repeats harmless.
 */
export async function POST(req: Request) {
  if (!env.WHATSAPP_APP_SECRET) return new Response("WhatsApp is not connected", { status: 503 });
  const raw = await req.text();
  if (!validMetaSignature(raw, req.headers.get("x-hub-signature-256"), env.WHATSAPP_APP_SECRET)) return new Response("Bad signature", { status: 401 });
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  for (const { from, ...message } of parseInbound(payload, env.WHATSAPP_PHONE_NUMBER_ID)) await receive("whatsapp", from, message);
  after(() => runJobs());
  return new Response("OK");
}
