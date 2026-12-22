import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { publish } from "@/lib/checks";
import type { Reply } from "@/lib/core/replies";
import { one, pool, rows } from "@/lib/db";
import { deleteContact, handle, purge, receive } from "@/lib/engine";
import { runJobs } from "@/lib/jobs";
import * as llm from "@/lib/llm";
import * as media from "@/lib/media";
import { searchRecord } from "@/lib/record";
import * as wa from "@/lib/whatsapp";
import { approve, archivedDocument, id, readyCheck } from "./helpers";

const sent = vi.spyOn(wa, "sendWhatsApp").mockResolvedValue();
beforeEach(async () => {
  vi.restoreAllMocks();
  sent.mockReset().mockResolvedValue();
  vi.spyOn(wa, "sendWhatsApp").mockImplementation(sent);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await pool.query("truncate rekodi.contacts, rekodi.claims, rekodi.jobs, rekodi.media, rekodi.checks, rekodi.publications, rekodi.documents, rekodi.rate_hits cascade");
});
afterAll(() => pool.end());

type Over = Partial<Parameters<typeof receive>[2]>;
const inbound = (body: string | null, over: Over = {}) =>
  ({ id: randomUUID(), kind: "text" as const, body, mediaId: null, forwarded: false, viral: false, ...over });
const web = async (body: string | null, who = "browser", over: Over = {}, mediaId: string | null = null): Promise<Reply[]> =>
  handle((await receive("web", who, inbound(body, over), mediaId))!);
const editorOf = (s: string) => ({ id: s, email: "e@test.local" });
const picture = (seed: number, text = "") =>
  sharp(Buffer.from(`<svg width="640" height="480"><rect width="640" height="480" fill="#fff"/><circle cx="${100 + seed * 90}" cy="200" r="${60 + seed * 25}" fill="#123"/><rect x="${400 - seed * 80}" y="280" width="180" height="150" fill="#a63"/><text x="20" y="40">${text}</text></svg>`));

describe("answers", () => {
  it("gives the published verdict, then the source, for the same claim", async () => {
    const { check, a } = await readyCheck();
    await publish(check, editorOf(a), null);
    const [reply] = await web("FORWARDED: The Committee approved 40 million for the Kibera clinic!!");
    expect(reply!.text).toContain("*TRUE*");
    const [source] = await web(reply!.buttons![0]!.id, "browser", { kind: "button" });
    expect(source!.text).toContain('"Committee approved KSh 40 million"');
    expect(source!.text).toContain("page 1");
  });
  it("shows the record without a verdict when nothing is published", async () => {
    await archivedDocument();
    const [reply] = await web("The Committee approved 40 million for Kibera clinic");
    expect(reply!.text).toContain("NOT CHECKED YET");
    expect(reply!.text).toContain("Hon. Example (Test North, ABC), Test document, page 1");
    expect(reply!.text).not.toMatch(/\*(TRUE|FALSE)\*/);
  });
  it("does not answer with loosely related records", async () => {
    await archivedDocument();
    expect((await web("The Kibera chief was arrested on Friday over missing cattle"))[0]!.text).toContain("We found nothing");
  });
  it("does not offer a passage that lacks the claim's figure or subject", async () => {
    await archivedDocument("hansard", "The House passed the Water Bill in 2023 after a long debate about the national budget and the finance committee.");
    for (const claim of ["The House passed the Finance Bill 2026", "The House passed the Mining Bill in 2023"]) {
      expect((await web(claim))[0]!.text, claim).toContain("We found nothing");
    }
  });
  it("does not use an unpublished draft", async () => {
    await readyCheck();
    await pool.query("delete from rekodi.passages");
    expect((await web("The Committee approved 40 million for the Kibera clinic"))[0]!.text).toContain("NOT CHECKED YET");
  });
  it("declines opinions and predictions", async () => {
    expect((await web("He is the best governor we ever had"))[0]!.text).toContain("opinion");
    expect((await web("That party will win the election"))[0]!.text).toContain("prediction");
  });
  it("replies in Kiswahili to Kiswahili", async () =>
    expect((await web("Je, serikali imeuza bandari ya Mombasa kwa siri?"))[0]!.text).toContain("BADO HAIJAKAGULIWA"));
});

describe("claims", () => {
  it("counts people, not messages, and marks viral ones", async () => {
    await web("The governor resigned on Monday", "a");
    await web("The governor resigned on Monday", "a");
    await web("The governor has resigned on Monday!", "b", { viral: true });
    expect(await rows("select submissions, viral from rekodi.claims")).toEqual([{ submissions: 2, viral: true }]);
  });
  it("makes one claim when many people ask at the same moment", async () => {
    await Promise.all(Array.from({ length: 8 }, (_, i) => web("The governor resigned on Monday", `p${i}`)));
    expect(await rows("select submissions from rekodi.claims")).toEqual([{ submissions: 8 }]);
  });
  it("limits how much one person can send", async () => {
    let last = "";
    for (let i = 0; i < 31; i++) last = (await web(`The minister bought house number ${i} there`))[0]!.text;
    expect(last).toContain("sent a lot");
  });
});

describe("WhatsApp", () => {
  const phone = "254700000001";
  const text = async (body: string, over: Over = {}) => { await receive("whatsapp", phone, inbound(body, over)); await runJobs(); };
  const last = () => sent.mock.calls.at(-1)![1] as Reply;

  it("ignores a redelivered message", async () => {
    const m = inbound("The governor resigned on Monday");
    expect(await receive("whatsapp", phone, m)).not.toBeNull();
    expect(await receive("whatsapp", phone, m)).toBeNull();
    await runJobs();
    expect(sent).toHaveBeenCalledTimes(1);
    expect(sent.mock.calls[0]![0]).toBe(phone);
  });
  it("retries only the send when WhatsApp is down", async () => {
    sent.mockRejectedValueOnce(new Error("HTTP 500"));
    await text("The governor resigned on Monday");
    await pool.query("update rekodi.jobs set run_at = now() where done_at is null");
    await runJobs();
    expect(sent).toHaveBeenCalledTimes(2);
    expect((await rows("select 1 from rekodi.messages where direction = 'out'")).length).toBe(1);
  });
  it("hands over to a person when handling keeps failing", async () => {
    vi.spyOn(wa, "downloadMedia").mockRejectedValue(new Error("network"));
    await receive("whatsapp", phone, inbound(null, { kind: "image", mediaId: "M" }));
    for (let i = 0; i < 6; i++) { await runJobs(); await pool.query("update rekodi.jobs set run_at = now() where done_at is null"); }
    expect((await one("select reason from rekodi.human_requests"))!.reason).toBe("Automatic handling failed");
    expect(last().text).toContain("a person will look at it");
  });
  it("stores no readable phone number", async () => {
    await text("The governor resigned on Monday");
    expect(JSON.stringify(await rows("select * from rekodi.contacts"))).not.toContain(phone);
  });
  it("sends the result to people who asked, then any correction", async () => {
    await text("The Committee approved 40 million for the Kibera clinic");
    const claim = (await one<{ id: string }>("select id from rekodi.claims"))!.id;
    await text(`notify:${claim}`, { kind: "button" });
    const { check, a, b } = await readyCheck({ claim_id: claim });
    await publish(check, editorOf(a), null);
    await runJobs();
    expect(last().text).toMatch(/You asked us to check this[\s\S]*\*TRUE\*/);

    await pool.query("update rekodi.checks set verdict = 'misleading' where id = $1", [check]);
    await approve(check, a); await approve(check, b);
    await publish(check, editorOf(a), "The money was for two clinics.");
    await runJobs();
    expect(last().text).toMatch(/We corrected an answer[\s\S]*\*MISLEADING\*[\s\S]*two clinics/);
    const count = sent.mock.calls.length;
    await text("hello");
    expect(sent.mock.calls.length).toBe(count + 1); // nothing repeated
  });
  it("holds results outside the 24-hour window until the person writes", async () => {
    await text("The Committee approved 40 million for the Kibera clinic");
    const claim = (await one<{ id: string }>("select id from rekodi.claims"))!.id;
    await text(`notify:${claim}`, { kind: "button" });
    await pool.query("update rekodi.contacts set last_seen_at = now() - interval '2 days'");
    const { check, a } = await readyCheck({ claim_id: claim });
    await publish(check, editorOf(a), null);
    const before = sent.mock.calls.length;
    await runJobs();
    expect(sent.mock.calls.length).toBe(before);
    await text("hi");
    expect(last().text).toContain("Here is the result");
  });
  it("deletes everything on request", async () => {
    await text("The governor resigned on Monday");
    await text("delete my data");
    expect(last().text).toContain("deleted");
    for (const t of ["contacts", "messages", "claims", "claim_askers"]) expect((await rows(`select 1 from rekodi.${t}`)).length, t).toBe(0);
  });
});

describe("pictures", () => {
  const send = async (bytes: Buffer, caption: string | null = null) => {
    const m = await media.storeMedia(bytes, "image/png");
    return web(caption, "browser", { kind: "image" }, m.id);
  };
  const read = (words: string, claims: string[] = []) =>
    vi.spyOn(llm, "readPicture").mockResolvedValue({ words, claims: claims.map((text) => ({ text, kind: "fact" })) });
  const published = async (bytes: Buffer, words: string) => {
    const m = await media.storeMedia(bytes, "image/png");
    await pool.query("update rekodi.media set text = $2 where id = $1", [m.id, words]);
    const { check, a } = await readyCheck({ verdict: "altered", media_ids: [m.id] });
    await publish(check, editorOf(a), null);
  };

  it("recognises a resized, recompressed copy", async () => {
    await published(await picture(1).png().toBuffer(), "Budget cut by 40 percent");
    read("Budget cut by 40 percent");
    expect((await send(await picture(1).resize(300).jpeg({ quality: 40 }).toBuffer()))[0]!.text).toContain("*ALTERED*");
  });
  it("does not give the verdict to a look-alike whose figure differs", async () => {
    await published(await picture(1, "40").png().toBuffer(), "Budget cut by 40 percent");
    read("Budget cut by 90 percent", ["The budget was cut by 90 percent"]);
    expect((await send(await picture(1, "90").png().toBuffer()))[0]!.text).toContain("NOT CHECKED YET");
    expect((await one("select reason from rekodi.human_requests"))!.reason).toContain("Similar picture, different words");
  });
  it("does not match a different or a blank picture", async () => {
    const blank = sharp({ create: { width: 200, height: 200, channels: 3, background: "#fff" } });
    await published(await picture(1).png().toBuffer(), "");
    read("");
    expect((await send(await picture(3).png().toBuffer()))[0]!.text).toContain("no words");
    expect(await media.pictureHash(await blank.png().toBuffer())).toBeNull();
  });
  it("sends an unreadable picture to a person", async () => {
    expect((await send(Buffer.from("not a picture")))[0]!.text).toContain("a person will look at it");
    expect((await rows("select 1 from rekodi.human_requests")).length).toBe(1);
  });
});

describe("voice", () => {
  const voice = async (heard: string | null, who = "browser") => {
    vi.spyOn(media, "transcribe").mockResolvedValue(heard);
    const m = await media.storeMedia(Buffer.from(randomUUID()), "audio/ogg; codecs=opus");
    return (await web(null, who, { kind: "audio" }, m.id))[0]!;
  };
  it("asks before checking what it heard", async () => {
    const reply = await voice("The governor resigned on Monday");
    expect(reply.text).toContain("Is that right?");
    expect((await rows("select 1 from rekodi.claims")).length).toBe(0);
    expect((await web(reply.buttons![0]!.id, "browser", { kind: "button" }))[0]!.text).toContain("NOT CHECKED YET");
  });
  it("does not let anyone else confirm it", async () => {
    const reply = await voice("The governor resigned on Monday");
    await web(reply.buttons![0]!.id, "stranger", { kind: "button" });
    expect((await rows("select 1 from rekodi.claims")).length).toBe(0);
  });
  it("goes to a person without a transcript", async () => {
    await voice(null);
    expect((await one("select reason from rekodi.human_requests"))!.reason).toBe("Voice note to listen to");
  });
});

describe("video", () => {
  // Real footage through the real ffmpeg.
  const clip = (args: string[]) => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "clip-")), "out.mp4");
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", args[0]!, "-t", "8", ...args.slice(1), "-pix_fmt", "yuv420p", file]);
    return readFileSync(file);
  };
  it("recognises reused footage but leaves the verdict to a person", async () => {
    const original = await media.storeMedia(clip(["testsrc=size=640x360:rate=10"]), "video/mp4");
    expect(original.hashes.length).toBeGreaterThan(0);
    const { check, a } = await readyCheck({ verdict: "out_of_context", media_ids: [original.id] });
    await publish(check, editorOf(a), null);
    const copy = await media.storeMedia(clip(["testsrc=size=640x360:rate=10", "-vf", "scale=320:180", "-crf", "36"]), "video/mp4");
    const [reply] = await web(null, "browser", { kind: "video" }, copy.id);
    expect(reply!.text).not.toContain("OUT OF CONTEXT");
    expect((await one("select reason from rekodi.human_requests"))!.reason).toContain("Footage looks like");
    const [same] = await web(null, "other", { kind: "video" }, original.id);
    expect(same!.text).toContain("OUT OF CONTEXT");
  });
});

it("quotes only words that are on the archived page", async () => {
  const doc = await archivedDocument();
  await pool.query("update rekodi.passages set text = 'Committee approved KSh 99 million for the Kibera clinic' where document_id = $1", [doc]);
  expect(await searchRecord("Committee approved Kibera clinic")).toEqual([]);
});

it("does not mistake the House for housing", async () => {
  await archivedDocument("hansard", "The House resolved to adjourn until Tuesday afternoon.");
  const homes = await archivedDocument("hansard", "The Ministry reported that the housing levy paid for new homes.");
  expect((await searchRecord("housing")).map((h) => h.documentId)).toEqual([homes]);
});

it("clears out old messages and files but keeps published pictures", async () => {
  await web("The governor resigned on Monday");
  const old = await media.storeMedia(Buffer.from("old"), "audio/ogg");
  const kept = await media.storeMedia(Buffer.from("kept"), "audio/ogg");
  await readyCheck({ media_ids: [kept.id] });
  await pool.query("update rekodi.messages set created_at = now() - interval '31 days'");
  await pool.query("update rekodi.media set created_at = now() - interval '31 days'");
  await purge();
  expect((await rows("select 1 from rekodi.messages")).length).toBe(0);
  expect((await rows("select id from rekodi.media")).map((r) => r.id)).toEqual([kept.id]);
  expect(old.id).not.toBe(kept.id);
});

it("keeps a claim other people also asked about", async () => {
  await web("The governor resigned on Monday", "a");
  await web("The governor resigned on Monday", "b");
  await deleteContact(await id("select id from rekodi.contacts limit 1"));
  expect((await rows("select 1 from rekodi.claims")).length).toBe(1);
});
