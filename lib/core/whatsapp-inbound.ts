/** Pure parsing of Meta's WhatsApp webhook payload into the few shapes the intake route handles. */

export type InboundMediaType = "image" | "audio" | "video" | "document";

export type InboundMessage =
  | { kind: "text"; id: string; phoneE164: string; text: string }
  | { kind: "media"; id: string; phoneE164: string; mediaType: InboundMediaType; mediaId: string; caption: string | null }
  | { kind: "location"; id: string; phoneE164: string; lat: number; lon: number; label: string | null }
  | { kind: "unsupported"; id: string; phoneE164: string };

const MEDIA_TYPES: readonly InboundMediaType[] = ["image", "audio", "video", "document"];
/** Carry no report content, so replying to them would only be noise. */
const SILENT_TYPES = new Set(["reaction", "system"]);

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export function parseWhatsAppMessages(payload: unknown): InboundMessage[] {
  const out: InboundMessage[] = [];
  for (const entry of arr(obj(payload)?.entry)) {
    for (const change of arr(obj(entry)?.changes)) {
      for (const raw of arr(obj(obj(change)?.value)?.messages)) {
        const parsed = parseOne(raw);
        if (parsed) out.push(parsed);
      }
    }
  }
  return out;
}

function parseOne(raw: unknown): InboundMessage | null {
  const m = obj(raw);
  const id = str(m?.id);
  const from = str(m?.from);
  const type = str(m?.type);
  if (!m || !id || !from || !type || SILENT_TYPES.has(type)) return null;
  const base = { id, phoneE164: from.startsWith("+") ? from : `+${from}` };

  if (type === "text") {
    const text = str(obj(m.text)?.body);
    return text ? { kind: "text", ...base, text } : null;
  }

  const mediaType = MEDIA_TYPES.find((t) => t === type);
  if (mediaType) {
    const media = obj(m[mediaType]);
    const mediaId = str(media?.id);
    if (mediaId) return { kind: "media", ...base, mediaType, mediaId, caption: str(media?.caption) };
  }

  if (type === "location") {
    const loc = obj(m.location);
    const lat = Number(loc?.latitude);
    const lon = Number(loc?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return { kind: "location", ...base, lat, lon, label: str(loc?.name) ?? str(loc?.address) };
    }
  }
  return { kind: "unsupported", ...base };
}

export const MEDIA_LABEL: Record<InboundMediaType, string> = {
  image: "Photo",
  audio: "Voice note",
  video: "Video",
  document: "Document",
};

const REF_PREFIX = "whatsapp:";

/** `reports.media_urls` holds a provider reference, never a public link: residents' photos are not public. */
export const toMediaRef = (type: InboundMediaType, id: string) => `${REF_PREFIX}${type}:${id}`;

export function parseMediaRef(ref: string): { type: InboundMediaType; id: string } | null {
  const match = /^whatsapp:(image|audio|video|document):([A-Za-z0-9_-]+)$/.exec(ref);
  return match ? { type: match[1] as InboundMediaType, id: match[2] } : null;
}
