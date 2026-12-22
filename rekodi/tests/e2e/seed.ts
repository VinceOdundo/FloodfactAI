import { execFileSync } from "node:child_process";
import { hashPassword } from "@/lib/crypto";
import { pool } from "@/lib/db";

/** A fresh database with three staff and one invented document. */
async function main() {
  if (!/_test$/.test(new URL(process.env.DATABASE_URL!).pathname)) throw new Error("The test database name must end in _test");
  await pool.query("drop schema if exists rekodi cascade; drop table if exists public.rekodi_migrations");
  execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/migrate.ts"], { env: process.env });
  const hash = await hashPassword("test-password");
  await pool.query(
    `insert into rekodi.staff (email, name, role, password_hash) values
     ('checker@test.local', 'Test Checker', 'checker', $1), ('editor@test.local', 'Test Editor', 'editor', $1), ('senior@test.local', 'Test Senior', 'senior', $1)`, [hash]);
  const text = "Hon. Sample Member (Test North, ABC): The Committee approved KSh 40 million for the Kibera clinic on Tuesday.";
  const { rows: [doc] } = await pool.query(
    `insert into rekodi.documents (source_id, url, title, doc_date, sha256, page_count)
     values ('hansard', 'https://parliament.go.ke/test.pdf', 'Test Hansard (invented)', '2026-12-01', repeat('ab', 32), 1) returning id`);
  await pool.query("insert into rekodi.document_pages values ($1, 1, $2)", [doc.id, text]);
  await pool.query(
    "insert into rekodi.passages (document_id, page, ord, speaker, constituency, party, text) values ($1, 1, 0, 'Hon. Sample Member', 'Test North', 'ABC', $2)", [doc.id, text.split(": ")[1]]);
}

main().finally(() => pool.end());
