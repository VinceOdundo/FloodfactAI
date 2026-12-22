import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import * as say from "@/lib/core/replies";
import { parseCommand, parseInbound } from "@/lib/core/whatsapp";
import { checkPassword, decrypt, encrypt, hashPassword, validMetaSignature } from "@/lib/crypto";
import { parseEnv } from "@/lib/env";
import { isMetaHost } from "@/lib/whatsapp";

const wrap = (messages: unknown[], phone = "P1") => ({ entry: [{ changes: [{ value: { metadata: { phone_number_id: phone }, messages } }] }] });

describe("parseInbound", () => {
  it("reads text, media, buttons and forward labels", () => {
    const got = parseInbound(wrap([
      { id: "1", from: "254700000001", type: "text", text: { body: "hi" } },
      { id: "2", from: "254700000001", type: "image", image: { id: "M", caption: "look" }, context: { frequently_forwarded: true } },
      { id: "3", from: "254700000001", type: "interactive", interactive: { button_reply: { id: "human" } } },
      { id: "4", from: "254700000001", type: "sticker", sticker: { id: "S" } },
      { id: "5", from: "254700000001", type: "reaction" },
    ]), "P1");
    expect(got.map((m) => [m.kind, m.body, m.mediaId, m.viral])).toEqual([
      ["text", "hi", null, false], ["image", "look", "M", true], ["button", "human", null, false], ["unsupported", null, null, false],
    ]);
  });
  it("ignores other numbers on the same app, and rubbish", () => {
    expect(parseInbound(wrap([{ id: "1", from: "2", type: "text", text: { body: "x" } }], "OTHER"), "P1")).toEqual([]);
    for (const junk of [null, 5, "x", {}, { entry: "x" }, { entry: [null] }]) expect(parseInbound(junk)).toEqual([]);
  });
});

it("understands commands but not sentences containing them", () => {
  expect(parseCommand("Futa data yangu!")).toBe("delete");
  expect(parseCommand("STOP")).toBe("delete");
  expect(parseCommand("Mtu")).toBe("human");
  expect(parseCommand("stop the finance bill now")).toBeNull();
});

it("only accepts requests signed by Meta", () => {
  const sig = "sha256=" + createHmac("sha256", "s").update("body").digest("hex");
  expect(validMetaSignature("body", sig, "s")).toBe(true);
  expect(validMetaSignature("tampered", sig, "s")).toBe(false);
  expect(validMetaSignature("body", null, "s")).toBe(false);
});

it("only sends the access token to Meta", () => {
  expect(isMetaHost("https://lookaside.fbsbx.com/x")).toBe(true);
  for (const bad of ["http://lookaside.fbsbx.com/x", "https://evilfbsbx.com", "https://fbsbx.com.evil.io", "nope"]) expect(isMetaHost(bad)).toBe(false);
});

it("seals numbers and passwords", async () => {
  expect(encrypt("254700000001")).not.toContain("2547");
  expect(decrypt(encrypt("254700000001"))).toBe("254700000001");
  const hash = await hashPassword("correct horse");
  expect(await checkPassword("correct horse", hash)).toBe(true);
  expect(await checkPassword("wrong", hash)).toBe(false);
});

it("refuses to start in production with missing secrets", () => {
  const good = { NODE_ENV: "production", DATABASE_URL: "x", APP_SECRET: "y".repeat(32), APP_URL: "https://example.org", CRON_SECRET: "z" };
  expect(() => parseEnv(good)).not.toThrow();
  expect(() => parseEnv({ ...good, APP_SECRET: undefined })).toThrow("APP_SECRET");
  expect(() => parseEnv({ ...good, WHATSAPP_ACCESS_TOKEN: "t" })).toThrow("WHATSAPP_APP_SECRET");
});

it("keeps every button within WhatsApp's 20 characters", () => {
  for (const l of ["en", "sw"] as const) for (const make of Object.values(say.button)) expect(make(l, "id").title.length).toBeLessThanOrEqual(20);
});
