import "server-only";
import { env } from "@/lib/config/env";
import { fetchWithTimeout } from "../shared";

const MAX_BYTES = 25 * 1024 * 1024;
/** Only types a browser can show inertly. HTML or SVG from a stranger must never render on our origin. */
const SAFE_TYPES = /^(image\/(jpeg|png|webp)|audio\/(ogg|mpeg|mp4|amr|aac)|video\/(mp4|3gpp)|application\/pdf)$/;

export type FetchedMedia = { ok: true; bytes: ArrayBuffer; contentType: string } | { ok: false; status: number; error: string };

/** Downloads one inbound attachment from Meta. Two steps: look up a short-lived URL, then fetch it. */
export async function fetchWhatsAppMedia(mediaId: string): Promise<FetchedMedia> {
  if (!env.WHATSAPP_ACCESS_TOKEN) return { ok: false, status: 503, error: "WhatsApp is not connected" };
  const headers = { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` };

  const lookup = await fetchWithTimeout(
    `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${encodeURIComponent(mediaId)}`,
    { headers }
  );
  if (!lookup.ok) return { ok: false, status: 404, error: "This attachment has expired on WhatsApp" };
  const meta = (await lookup.json()) as { url?: string; mime_type?: string; file_size?: number };

  const contentType = (meta.mime_type ?? "").split(";")[0].trim().toLowerCase();
  if (!meta.url || !isMetaHost(meta.url)) return { ok: false, status: 502, error: "Unexpected response from WhatsApp" };
  if (!SAFE_TYPES.test(contentType)) return { ok: false, status: 415, error: `Cannot show ${contentType || "this file type"}` };
  if ((meta.file_size ?? 0) > MAX_BYTES) return { ok: false, status: 413, error: "This attachment is too large to show" };

  const file = await fetchWithTimeout(meta.url, { headers, timeoutMs: 20_000 });
  if (!file.ok) return { ok: false, status: 502, error: "Could not download this attachment" };
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) return { ok: false, status: 413, error: "This attachment is too large to show" };
  return { ok: true, bytes, contentType };
}

/** The access token goes with the request, so it must only ever go to Meta. */
export function isMetaHost(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && /(^|\.)(fbsbx\.com|facebook\.com|fbcdn\.net|whatsapp\.net)$/.test(hostname);
  } catch {
    return false;
  }
}
