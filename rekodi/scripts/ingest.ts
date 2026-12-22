import { pool } from "@/lib/db";
import { addDocument, ingestHansard } from "@/lib/record";

/** npm run ingest -- 10            newest 10 Hansard sittings we lack
 *  npm run ingest -- <pdf-url> "Title" 2026-02-24 */
async function main() {
  const [first = "5", title, date] = process.argv.slice(2);
  if (/^\d+$/.test(first)) console.log(`${await ingestHansard(Number(first), console.log)} new documents`);
  else if (title) console.log(`Saved ${await addDocument(first, title, date ?? null)}`);
  else throw new Error("Give the document a title");
}

main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exitCode = 1; }).finally(() => pool.end());
