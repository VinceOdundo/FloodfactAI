import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { publish } from "@/lib/checks";
import { pool, rows } from "@/lib/db";
import { env } from "@/lib/env";
import { handle, receive } from "@/lib/engine";
import { archivedDocument, readyCheck } from "./helpers";

/** Stands in for the model at the network edge, so everything on our side is the real code. */
type Call = { system: string; tools?: unknown; messages: Array<{ content: unknown }>; output_config?: { format?: unknown } };
let reply: (call: Call, n: number) => unknown;
const calls: Call[] = [];
const json = (v: unknown, stop = "end_turn") => ({ stop_reason: stop, content: [{ type: "text", text: JSON.stringify(v) }] });
const both = (en: string, sw = en) => ({ en, sw });
const QUOTE = "Committee approved KSh 40 million for the Kibera clinic";
const CLAIM = "The Committee approved 40 million for Kibera clinic";
const draft = (over = {}) => ({
  kind: "fact", accuses: false, quotes: [{ source: "S1", quote: QUOTE }], finding: "supported",
  answer: both("Hansard records approval of KSh 40 million.", "Hansard inaonyesha KSh milioni 40 ziliidhinishwa."),
  context: both("Approval is not payment.", "Kuidhinisha si kulipa."), missing: both("Proof of payment.", "Uthibitisho wa malipo."), ...over,
});
const kind = (c: Call) => (c.system.startsWith("You research") ? "research" : c.system.startsWith("You write") ? "judge" : c.system.startsWith("You are the last") ? "challenge" : "read");
/** The usual course: claims, research, a draft, no objection. */
const usual = (judge: (n: number) => unknown = () => draft(), challenge: unknown = { problem: "", holds: true }) => {
  let n = 0;
  return (c: Call) => ({
    read: () => json({ claims: [{ text: CLAIM, english: CLAIM, kind: "fact" }] }),
    research: () => ({ stop_reason: "end_turn", content: [{ type: "text", text: "Notes." }] }),
    judge: () => json(judge(n++)), challenge: () => json(challenge),
  })[kind(c)]();
};
const ask = async (text = CLAIM) => (await handle((await receive("web", randomUUID(), { id: randomUUID(), kind: "text", body: text, mediaId: null, forwarded: false, viral: false }, null))!))[0]!.text;
const count = (k: string) => calls.filter((c) => kind(c) === k).length;

beforeEach(async () => {
  calls.length = 0;
  vi.restoreAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  env.ANTHROPIC_API_KEY = "test";
  vi.stubGlobal("fetch", async (_: unknown, init: RequestInit) => {
    const call = JSON.parse(String(init.body)) as Call;
    calls.push(call);
    const out = reply(call, calls.length);
    return out instanceof Response ? out : Response.json({ id: "m", type: "message", role: "assistant", model: "m", usage: { input_tokens: 1, output_tokens: 1 }, ...(out as object) });
  });
  await pool.query("truncate rekodi.contacts, rekodi.claims, rekodi.jobs, rekodi.media, rekodi.checks, rekodi.publications, rekodi.documents, rekodi.rate_hits cascade");
  await archivedDocument();
});
afterAll(() => { vi.unstubAllGlobals(); return pool.end(); });

it("answers from the record with context, and asks the model once for the same claim", async () => {
  reply = usual();
  const text = await ask();
  expect(text).toContain("THE RECORD SUPPORTS THIS");
  expect(text).toContain(`"${QUOTE}"`);
  expect(text).toContain("Approval is not payment.");
  expect(await ask()).toContain("THE RECORD SUPPORTS THIS");
  expect(count("judge")).toBe(1);
  expect(await rows("select finding from rekodi.readings")).toEqual([{ finding: "supported" }]);
  expect(await rows("select 1 from rekodi.claims where status = 'new'")).toHaveLength(1); // people still check it
});
it("makes the model rewrite a false quote, and drops the answer if it does it again", async () => {
  const fake = draft({ quotes: [{ source: "S1", quote: "Committee stole KSh 40 million from the Kibera clinic" }] });
  reply = usual((n) => (n === 0 ? fake : draft()));
  expect(await ask()).toContain("THE RECORD SUPPORTS THIS");
  expect(count("judge")).toBe(2);

  await pool.query("truncate rekodi.claims cascade");
  reply = usual(() => fake);
  const text = await ask();
  expect(text).toContain("NOT CHECKED YET");
  expect(text).not.toContain("stole");
  expect(await rows("select 1 from rekodi.readings")).toHaveLength(0);
});
it("drops an answer that the second reading objects to", async () => {
  reply = usual(undefined, { problem: "A speech is not proof.", holds: false });
  expect(await ask()).toContain("NOT CHECKED YET");
  expect(count("challenge")).toBe(2);
});
it("still answers when the AI is refused, limited or down", async () => {
  for (const status of [403, 400]) {
    reply = () => Response.json({ error: { type: "x", message: "no" } }, { status });
    expect(await ask()).toContain("NOT CHECKED YET");
  }
});
it("carries on with the archive when web search is refused", async () => {
  const go = usual();
  reply = (c) => (kind(c) === "research" && JSON.stringify(c.tools).includes("web_search") ? Response.json({ error: { type: "invalid_request_error", message: "no web" } }, { status: 400 }) : go(c));
  expect(await ask()).toContain("THE RECORD SUPPORTS THIS");
});
it("uses only the listed websites, and quotes only the words they returned", async () => {
  const go = usual(() => draft({ quotes: [{ source: "S2", quote: "The clinic received KSh 40 million" }] }));
  const cited = (url: string, words: string) => ({ type: "text", text: "Note.", citations: [{ type: "web_search_result_location", url, title: "Page", cited_text: words, encrypted_index: "x" }] });
  reply = (c) => (kind(c) === "research"
    ? { stop_reason: "end_turn", content: [cited("https://parliament.go.ke.evil.example/x", "The clinic received nothing"), cited("https://www.treasury.go.ke/x", "The clinic received KSh 40 million")] } : go(c));
  const text = await ask();
  expect(text).toContain("https://www.treasury.go.ke/x");
  expect(JSON.stringify(calls.find((c) => kind(c) === "judge"))).not.toContain("evil.example");
});
it("never replaces a published verdict", async () => {
  const { check, a } = await readyCheck();
  await publish(check, { id: a, email: "e@test.local" }, null);
  reply = usual();
  expect(await ask()).toContain("*TRUE*");
  expect(count("research")).toBe(0);
});
it("gives an opinion its context without ruling on it", async () => {
  const go = usual(() => draft({ kind: "opinion", finding: "unsettled" }));
  reply = (c) => (kind(c) === "read" ? json({ claims: [{ text: CLAIM, english: CLAIM, kind: "opinion" }] }) : go(c));
  const text = await ask();
  expect(text).toContain("THIS IS AN OPINION");
  expect(text).toContain("Approval is not payment.");
});
