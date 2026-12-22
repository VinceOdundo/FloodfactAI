import { execFileSync } from "node:child_process";

/** Runs before each Vercel build. Production deploys update the tables; the first one also fills an empty database. */
async function main() {
  if (process.env.VERCEL_ENV !== "production") return console.log("Not a production deploy: the database is left alone");

  const missing = ["DATABASE_URL", "APP_SECRET", "CRON_SECRET"].filter((k) => !process.env[k]?.trim());
  if (missing.length) throw new Error(`Add these in Vercel, under Settings > Environment Variables, then redeploy: ${missing.join(", ")}`);
  if (/\[.*\]/.test(process.env.DATABASE_URL!)) throw new Error("DATABASE_URL still has a placeholder in square brackets. Put the database password there.");

  execFileSync("npm", ["run", "migrate"], { stdio: "inherit" });

  const { audit, one, pool } = await import("@/lib/db");
  try {
    const email = process.env.FIRST_STAFF_EMAIL?.trim().toLowerCase();
    const password = process.env.FIRST_STAFF_PASSWORD;
    if (email && password && !(await one("select 1 from rekodi.staff limit 1"))) {
      if (!email.includes("@") || password.length < 12) throw new Error("FIRST_STAFF_EMAIL must be an email address and FIRST_STAFF_PASSWORD at least 12 characters");
      const { hashPassword } = await import("@/lib/crypto");
      await pool.query("insert into rekodi.staff (email, name, role, password_hash) values ($1, $2, 'senior', $3)",
        [email, process.env.FIRST_STAFF_NAME?.trim() || "Senior editor", await hashPassword(password)]);
      await audit("first deploy", "staff_saved", email, { role: "senior" });
      console.log("Created the first staff login");
    }
    if (!(await one("select 1 from rekodi.documents limit 1"))) {
      const { ingestHansard } = await import("@/lib/record");
      // Parliament's site being down should not stop the site going live; the daily job tries again.
      const saved = await ingestHansard(12, console.log).catch((err) => { console.error("Could not load Hansard:", err); return 0; });
      console.log(`Loaded ${saved} Hansard sittings`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exitCode = 1; });
