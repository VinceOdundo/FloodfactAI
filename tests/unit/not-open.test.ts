import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => ({ value: "admin" }) }) }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

/** A live site with no database must not invent alerts, lose reports or let anyone in. */
it("a production site without a database shows no samples, refuses reports and has no sign-in", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("DEMO_MODE", "true");
  const { POST } = await import("@/app/api/reports/route");
  const res = await POST(new Request("https://x.test/api/reports", { method: "POST", body: JSON.stringify({ rawText: "Water is rising" }) }));
  expect(res.status).toBe(503);
  expect((await res.json()).error).toContain("999");
  expect(await (await import("@/lib/data/queries/public")).getPublicAlertFeed()).toEqual([]);
  expect(await (await import("@/lib/auth/session")).getSession()).toBeNull();
});
