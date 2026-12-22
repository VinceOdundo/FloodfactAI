import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseMediaRef, parseWhatsAppMessages, toMediaRef } from "@/lib/core/whatsapp-inbound";
import { isMetaHost } from "@/lib/providers/whatsapp/media";
import { POST } from "@/app/api/webhooks/whatsapp/route";

const m = vi.hoisted(() => ({
  env: { NODE_ENV: "production", WHATSAPP_APP_SECRET: "secret" as string | undefined },
  background: [] as Array<() => Promise<unknown>>,
  claim: vi.fn(),
  release: vi.fn(),
  createReport: vi.fn(),
  classify: vi.fn(),
  review: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@/lib/config/env", () => ({ env: m.env, isDemoMode: () => false }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (fn: () => Promise<unknown>) => m.background.push(fn),
}));
vi.mock("@/lib/data/inbound-messages", () => ({ claimInboundMessage: m.claim, releaseInboundMessage: m.release }));
vi.mock("@/lib/data/reports", () => ({ createReport: m.createReport }));
vi.mock("@/lib/pipeline/classify", () => ({ runClassificationPipeline: m.classify }));
vi.mock("@/lib/pipeline/media-intake", () => ({ runHumanReviewIntake: m.review }));
vi.mock("@/lib/providers/whatsapp", () => ({ sendWhatsAppMessage: m.send }));

const wrap = (...messages: object[]) => ({ entry: [{ changes: [{ value: { messages } }] }] });

async function deliver(payload: object, signature?: string) {
  const body = JSON.stringify(payload);
  const sig = signature ?? "sha256=" + createHmac("sha256", "secret").update(body).digest("hex");
  const res = await POST(
    new NextRequest("http://localhost/api/webhooks/whatsapp", { method: "POST", body, headers: { "x-hub-signature-256": sig } })
  );
  for (const work of m.background.splice(0)) await work();
  return res;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.env.WHATSAPP_APP_SECRET = "secret";
  m.claim.mockResolvedValue(true);
  m.release.mockResolvedValue(undefined);
  m.createReport.mockResolvedValue("r1");
});

describe("WhatsApp webhook", () => {
  it("classifies text", async () => {
    await deliver(wrap({ id: "w1", from: "254700", type: "text", text: { body: "Maji yanapanda" } }));
    expect(m.createReport).toHaveBeenCalledWith(expect.objectContaining({ rawText: "Maji yanapanda", phoneE164: "+254700" }));
    expect(m.classify).toHaveBeenCalledWith("r1");
  });

  it.each([
    ["image", "Photo"],
    ["audio", "Voice note"],
    ["video", "Video"],
    ["document", "Document"],
  ])("sends %s to a person and never auto-classifies it", async (type, label) => {
    await deliver(wrap({ id: "w1", from: "254700", type, [type]: { id: "MEDIA1" } }));
    expect(m.createReport).toHaveBeenCalledWith(
      expect.objectContaining({ mediaUrls: [`whatsapp:${type}:MEDIA1`], hazardType: "other" })
    );
    expect(m.review).toHaveBeenCalledWith("r1", expect.stringContaining(label));
    expect(m.classify).not.toHaveBeenCalled();
  });

  it("replies to message types it cannot handle, but not to reactions", async () => {
    await deliver(wrap({ id: "w1", from: "254700", type: "sticker" }, { id: "w2", from: "254700", type: "reaction" }));
    expect(m.send).toHaveBeenCalledTimes(1);
  });

  it("ignores redelivered messages", async () => {
    m.claim.mockResolvedValue(false);
    const res = await deliver(wrap({ id: "w1", from: "254700", type: "text", text: { body: "hi" } }));
    expect(res.status).toBe(200);
    expect(m.createReport).not.toHaveBeenCalled();
  });

  it("asks Meta to retry when a report cannot be saved, without losing the others", async () => {
    m.createReport.mockRejectedValueOnce(new Error("db down"));
    const res = await deliver(
      wrap(
        { id: "w1", from: "254700", type: "text", text: { body: "one" } },
        { id: "w2", from: "254700", type: "text", text: { body: "two" } }
      )
    );
    expect(res.status).toBe(500);
    expect(m.release).toHaveBeenCalledWith("whatsapp", "w1");
    expect(m.classify).toHaveBeenCalledTimes(1);
  });

  it("rejects forged and unverifiable requests", async () => {
    const msg = wrap({ id: "w1", from: "254700", type: "text", text: { body: "hi" } });
    expect((await deliver(msg, "sha256=bad")).status).toBe(401);
    m.env.WHATSAPP_APP_SECRET = undefined;
    expect((await deliver(msg)).status).toBe(503);
    expect(m.createReport).not.toHaveBeenCalled();
  });
});

describe("parsing", () => {
  it("survives junk", () => {
    for (const junk of [null, 1, "x", {}, { entry: "no" }, wrap({ type: "text" }), wrap({ id: "a", from: "1", type: "text" })]) {
      expect(parseWhatsAppMessages(junk)).toEqual([]);
    }
  });

  it("reads location pins, including zero coordinates", () => {
    const [loc] = parseWhatsAppMessages(wrap({ id: "a", from: "1", type: "location", location: { latitude: 0, longitude: 36.8 } }));
    expect(loc).toMatchObject({ kind: "location", lat: 0, lon: 36.8 });
  });

  it("round-trips media references and rejects anything else", () => {
    expect(parseMediaRef(toMediaRef("audio", "123"))).toEqual({ type: "audio", id: "123" });
    expect(parseMediaRef("https://evil.example/x")).toBeNull();
    expect(parseMediaRef("whatsapp:image:../secrets")).toBeNull();
  });

  it("only sends the access token to Meta", () => {
    expect(isMetaHost("https://lookaside.fbsbx.com/whatsapp_business/x")).toBe(true);
    expect(isMetaHost("https://fbsbx.com.evil.example/x")).toBe(false);
    expect(isMetaHost("http://lookaside.fbsbx.com/x")).toBe(false);
  });
});
