/** Pure parsing of Meta's webhook payload. */
export type MediaKind = "image" | "audio" | "video" | "document";

export interface Inbound {
  id: string;
  from: string; // digits only
  kind: "text" | "button" | MediaKind | "unsupported";
  body: string | null; // text, caption, or button id
  mediaId: string | null;
  forwarded: boolean;
  viral: boolean; // WhatsApp's "forwarded many times" label
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export function parseInbound(payload: unknown, phoneNumberId?: string): Inbound[] {
  const out: Inbound[] = [];
  for (const entry of arr(obj(payload).entry)) {
    for (const change of arr(obj(entry).changes)) {
      const value = obj(obj(change).value);
      // One Meta app can serve several numbers. Only handle our own.
      const target = str(obj(value.metadata).phone_number_id);
      if (phoneNumberId && target && target !== phoneNumberId) continue;
      for (const raw of arr(value.messages)) {
        const m = obj(raw);
        const id = str(m.id);
        const from = str(m.from)?.replace(/\D/g, "");
        const type = str(m.type);
        if (!id || !from || !type || type === "reaction" || type === "system") continue;
        const context = obj(m.context);
        const viral = context.frequently_forwarded === true;
        const base = { id, from, mediaId: null, forwarded: viral || context.forwarded === true, viral };
        const media = obj(m[type]);
        if (type === "text") out.push({ ...base, kind: "text", body: str(media.body) });
        else if (type === "interactive") out.push({ ...base, kind: "button", body: str(obj(media.button_reply).id) });
        else if ((type === "image" || type === "audio" || type === "video" || type === "document") && str(media.id)) {
          out.push({ ...base, kind: type, body: str(media.caption), mediaId: str(media.id) });
        } else out.push({ ...base, kind: "unsupported", body: null });
      }
    }
  }
  return out;
}

export type Command = "help" | "delete" | "human" | "en" | "sw";

const COMMANDS: Array<[Command, RegExp]> = [
  ["delete", /^(delete my data|delete|futa data yangu|futa|stop)$/],
  ["human", /^(talk to a person|human|person|mtu|ongea na mtu)$/],
  ["en", /^(en|english)$/],
  ["sw", /^(sw|swahili|kiswahili)$/],
  ["help", /^(hi|hello|hey|help|menu|start|habari|jambo|sasa|niaje|msaada|mambo)$/],
];

export function parseCommand(text: string): Command | null {
  const t = text.toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
  return COMMANDS.find(([, re]) => re.test(t))?.[0] ?? null;
}
