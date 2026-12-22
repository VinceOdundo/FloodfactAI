import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { similarity } from "@/lib/core/match";
import { numbers } from "@/lib/core/text";
import type { MediaKind } from "@/lib/core/whatsapp";
import { sha256 } from "@/lib/crypto";
import { one, rows } from "@/lib/db";
import { env } from "@/lib/env";

const run = promisify(execFile);
const MIME: Record<string, MediaKind> = {
  "image/jpeg": "image", "image/png": "image", "image/webp": "image",
  "audio/ogg": "audio", "audio/mpeg": "audio", "audio/mp4": "audio", "audio/aac": "audio", "audio/amr": "audio",
  "audio/webm": "audio", "audio/wav": "audio", "audio/x-wav": "audio",
  "video/mp4": "video", "video/3gpp": "video", "video/webm": "video",
  "application/pdf": "document",
};
export const MAX_MEDIA_BYTES = 20 * 1024 * 1024;
export const cleanMime = (mime: string) => mime.split(";")[0]!.trim().toLowerCase();
export const mediaKind = (mime: string): MediaKind | null => MIME[cleanMime(mime)] ?? null;

/** 256-bit difference hash: survives resizing and recompression, not cropping or edits to large areas. */
export async function pictureHash(image: Buffer): Promise<string | null> {
  const px = await sharp(image, { limitInputPixels: 50_000_000 })
    .rotate().greyscale().resize(17, 16, { fit: "fill" }).raw().toBuffer();
  let bits = "";
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) bits += px[y * 17 + x]! > px[y * 17 + x + 1]! ? "1" : "0";
  const ones = bits.replaceAll("0", "").length;
  // Nearly flat pictures all hash alike, so they must never match anything.
  return ones < 32 || ones > 224 ? null : bits;
}

export const forReading = (image: Buffer) =>
  sharp(image, { limitInputPixels: 50_000_000 })
    .rotate().resize(1568, 1568, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();

async function inTemp<T>(bytes: Buffer, work: (dir: string, file: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(path.join(tmpdir(), "rekodi-"));
  try {
    const file = path.join(dir, "input");
    await writeFile(file, bytes);
    return await work(dir, file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const ffmpeg = (args: string[]) =>
  run(env.FFMPEG_PATH, ["-nostdin", "-v", "error", "-protocol_whitelist", "file", ...args], { timeout: 60_000 });

/** Up to six frames spread through the first ten minutes. */
export async function videoHashes(video: Buffer): Promise<string[]> {
  return inTemp(video, async (dir, file) => {
    await ffmpeg(["-t", "600", "-i", file, "-vf", "fps=1,select='not(mod(n,5))',scale=320:-2", "-fps_mode", "vfr", "-frames:v", "6", path.join(dir, "f%d.png")]);
    const frames = (await readdir(dir)).filter((f) => f.endsWith(".png")).sort();
    const hashes = await Promise.all(frames.map(async (f) => pictureHash(await readFile(path.join(dir, f)))));
    return hashes.filter((h): h is string => h !== null);
  });
}

export const transcriptionLive = () => Boolean(env.TRANSCRIBE_URL);

/** Speech to text, from a voice note or a video's sound. Null when there is no service or nothing was heard. */
export async function transcribe(media: Buffer): Promise<string | null> {
  if (!env.TRANSCRIBE_URL) return null;
  const mp3 = await inTemp(media, async (dir, file) => {
    const out = path.join(dir, "out.mp3");
    await ffmpeg(["-t", "300", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", out]);
    return readFile(out);
  });
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(mp3)], { type: "audio/mpeg" }), "audio.mp3");
  form.set("model", env.TRANSCRIBE_MODEL);
  form.set("response_format", "json");
  const res = await fetch(env.TRANSCRIBE_URL, {
    method: "POST",
    body: form,
    headers: env.TRANSCRIBE_API_KEY ? { Authorization: `Bearer ${env.TRANSCRIBE_API_KEY}` } : {},
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`Transcription failed: HTTP ${res.status}`);
  const text = ((await res.json()) as { text?: string }).text?.trim();
  return text || null;
}

export interface StoredMedia { id: string; kind: MediaKind; text: string | null; hashes: string[] }

export async function storeMedia(bytes: Buffer, mime: string): Promise<StoredMedia> {
  const kind = mediaKind(mime);
  if (!kind) throw new Error("Unsupported media type");
  const sha = sha256(bytes);
  let hashes: string[] = [];
  try {
    if (kind === "image") hashes = [await pictureHash(bytes)].filter((h): h is string => h !== null);
    if (kind === "video") hashes = await videoHashes(bytes);
  } catch (err) {
    // Unreadable files still go to a person.
    console.error("Fingerprinting failed:", err instanceof Error ? err.message.slice(0, 200) : err);
  }
  return (await one<StoredMedia>(
    `insert into rekodi.media (sha256, kind, mime, bytes, hashes) values ($1, $2, $3, $4, $5::bit(256)[])
     on conflict (sha256) do update set bytes = coalesce(rekodi.media.bytes, excluded.bytes)
     returning id, kind, text, hashes::text[]`,
    [sha, kind, cleanMime(mime), bytes, hashes]
  ))!;
}

export interface MediaMatch { check_id: string; slug: string; claim_text: string; distance: number; text: string | null; exact: boolean }

/** Published checks whose picture or footage looks like this one. */
export function similarPublished(mediaId: string): Promise<MediaMatch[]> {
  return rows<MediaMatch>(
    `select c.check_id, c.slug, c.claim_text, k.text, (k.id = m.id) as exact,
       case when k.id = m.id then 0 else
         (select min(bit_count(a # b))::int from unnest(m.hashes) a, unnest(k.hashes) b) end as distance
     from rekodi.media m
     join rekodi.live_checks c on cardinality(c.media_ids) > 0
     join rekodi.media k on k.id = any(c.media_ids)
     where m.id = $1 and (k.id = m.id or exists
       (select 1 from unnest(m.hashes) a, unnest(k.hashes) b where bit_count(a # b) <= 24))
     order by distance limit 5`,
    [mediaId]
  );
}

/**
 * Whether a look-alike is close enough to answer automatically. Two screenshots
 * can look the same while one word or figure differs, so unless the file is
 * identical, the words must agree too. Video always goes to a person: the same
 * footage often carries a new voice-over.
 */
export function sameContent(kind: MediaKind, wordsSeen: string | null, match: MediaMatch): boolean {
  if (match.exact) return true;
  if (kind !== "image" || wordsSeen === null || match.text === null) return false;
  if (wordsSeen === "" && match.text === "") return match.distance <= 10;
  return similarity(wordsSeen, match.text) >= 0.9 && numbers(wordsSeen).join() === numbers(match.text).join();
}
