import { X509Certificate } from "node:crypto";
import { expect, it } from "vitest";
import { connection } from "@/lib/database-url";
import { parseEnv } from "@/lib/env";

it("always checks who a Supabase database is, even if the address says not to", () => {
  const c = connection("postgresql://postgres.ref:p%40ss@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=disable");
  expect(c.connectionString).toBe("postgresql://postgres.ref:p%40ss@aws-0-eu-central-1.pooler.supabase.com:6543/postgres");
  expect(c.ssl?.rejectUnauthorized).toBe(true);
  expect(new X509Certificate(c.ssl!.ca).subject).toContain("Supabase Root 2021 CA");
});

it("leaves other databases alone", () => {
  const local = "postgresql://postgres:postgres@localhost:5432/rekodi_dev";
  expect(connection(local)).toEqual({ connectionString: local });
});

it("uses the address Vercel gives unless one is set", () => {
  const base = { NODE_ENV: "production", DATABASE_URL: "x", APP_SECRET: "s".repeat(32), CRON_SECRET: "c", VERCEL_PROJECT_PRODUCTION_URL: "rekodi.vercel.app" };
  expect(parseEnv(base).APP_URL).toBe("https://rekodi.vercel.app");
  expect(parseEnv({ ...base, APP_URL: "https://rekodi.example" }).APP_URL).toBe("https://rekodi.example");
});
