import { randomBytes } from "node:crypto";
import { hashPassword } from "@/lib/crypto";
import { audit, pool } from "@/lib/db";

/** npm run staff:add -- name@example.org "Full Name" checker|editor|senior
 *  Running it again for the same person resets their password and role. */
async function main() {
  const [email, name, role] = process.argv.slice(2);
  if (!email?.includes("@") || !name || !["checker", "editor", "senior"].includes(role ?? "")) {
    throw new Error('Usage: npm run staff:add -- name@example.org "Full Name" checker|editor|senior');
  }
  const password = randomBytes(12).toString("base64url");
  await pool.query(
    `insert into rekodi.staff (email, name, role, password_hash) values ($1, $2, $3, $4)
     on conflict (email) do update set name = excluded.name, role = excluded.role, password_hash = excluded.password_hash, active = true`,
    [email.toLowerCase(), name, role, await hashPassword(password)]);
  await pool.query("delete from rekodi.staff_sessions where staff_id = (select id from rekodi.staff where email = $1)", [email.toLowerCase()]);
  await audit("command line", "staff_saved", email.toLowerCase(), { role });
  console.log(`${name} can sign in as ${email.toLowerCase()}\nPassword (shown once): ${password}`);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exitCode = 1; }).finally(() => pool.end());
