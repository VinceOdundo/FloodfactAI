import "server-only";
import type { Reply } from "@/lib/core/replies";
import { env, whatsappLive } from "@/lib/env";
import { cleanMime, MAX_MEDIA_BYTES, mediaKind } from "@/lib/media";

const base = () => `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}`;
const auth = () => ({ Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` });

async function post(body: object): Promise<void> {
  const res = await fetch(`${base()}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { ...auth(), "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`WhatsApp refused the message: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
}

/** Without credentials, messages are dropped with a log line that never includes the number or the text. */
export async function sendWhatsApp(to: string, reply: Reply): Promise<void> {
  if (!whatsappLive()) {
    console.info(`[whatsapp not connected] would send ${reply.text.length} characters`);
    return;
  }
  // Interactive messages hold 1,024 characters, plain text 4,096.
  const fits = reply.text.length <= 1024 && reply.buttons?.length;
  if (!fits) await post({ to, type: "text", text: { body: reply.text.slice(0, 4096), preview_url: false } });
  if (reply.buttons?.length) {
    const image = reply.image?.startsWith("https://") && fits ? { header: { type: "image", image: { link: reply.image } } } : {};
    await post({
      to,
      type: "interactive",
      interactive: {
        type: "button",
        ...image,
        body: { text: fits ? reply.text : "—" },
        action: { buttons: reply.buttons.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id, title: b.title.slice(0, 20) } })) },
      },
    });
  }
}

/** Shows the blue ticks and "typing" while we work. Cosmetic, so failures are ignored. */
export async function markRead(messageId: string): Promise<void> {
  if (!whatsappLive()) return;
  await post({ status: "read", message_id: messageId, typing_indicator: { type: "text" } }).catch(() => undefined);
}

/** The access token travels with the download, so it may only go to Meta. */
export function isMetaHost(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const u = new URL(url);
  return u.protocol === "https:" && /(^|\.)(fbsbx\.com|facebook\.com|fbcdn\.net|whatsapp\.net)$/.test(u.hostname);
}

export async function downloadMedia(mediaId: string): Promise<{ bytes: Buffer; mime: string }> {
  const look = await fetch(`${base()}/${encodeURIComponent(mediaId)}`, { headers: auth(), signal: AbortSignal.timeout(15_000) });
  if (!look.ok) throw new Error(`Media lookup failed: HTTP ${look.status}`);
  const meta = (await look.json()) as { url?: string; mime_type?: string; file_size?: number };
  const mime = cleanMime(meta.mime_type ?? "");
  if (!meta.url || !isMetaHost(meta.url)) throw new Error("Unexpected media address");
  if (!mediaKind(mime) || (meta.file_size ?? 0) > MAX_MEDIA_BYTES) throw new Error(`Cannot accept this file (${mime})`);
  const file = await fetch(meta.url, { headers: auth(), signal: AbortSignal.timeout(60_000) });
  if (!file.ok) throw new Error(`Media download failed: HTTP ${file.status}`);
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > MAX_MEDIA_BYTES) throw new Error("File is too large");
  return { bytes, mime };
}
