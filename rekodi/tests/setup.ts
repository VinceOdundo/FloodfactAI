import { execFileSync } from "node:child_process";
import { Client } from "pg";

/** Rebuilds the test database from the real migrations. Refuses to touch any other database. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/rekodi_test";
  if (!/_test$/.test(new URL(url).pathname)) throw new Error("The test database name must end in _test");
  const db = new Client(url);
  await db.connect();
  await db.query("drop schema if exists rekodi cascade; drop table if exists public.rekodi_migrations");
  await db.end();
  execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/migrate.ts"], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
}
