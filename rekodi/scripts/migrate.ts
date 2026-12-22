import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pool, transaction } from "@/lib/db";

/** Applies new files in db/migrations, once each, in order. Safe to run on every deploy. */
const dir = path.join(import.meta.dirname, "../db/migrations");

async function main() {
  await pool.query("create table if not exists public.rekodi_migrations (name text primary key, applied_at timestamptz not null default now())");
  await pool.query("alter table public.rekodi_migrations enable row level security");
  await transaction(async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtext('rekodi.migrate'))");
    const done = new Set((await db.query<{ name: string }>("select name from public.rekodi_migrations")).rows.map((r) => r.name));
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await db.query(readFileSync(path.join(dir, name), "utf8"));
      await db.query("insert into public.rekodi_migrations (name) values ($1)", [name]);
      console.log(`Applied ${name}`);
    }
  });
  console.log("Database is up to date");
}

main().catch((err) => { console.error(err); process.exitCode = 1; }).finally(() => pool.end());
