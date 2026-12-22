import "server-only";
import { Pool, types, type PoolClient, type QueryResultRow } from "pg";
import { connection } from "@/lib/database-url";
import { env } from "@/lib/env";

types.setTypeParser(types.builtins.INT8, Number);
types.setTypeParser(types.builtins.DATE, (v) => v); // keep dates as YYYY-MM-DD, with no time zone shift

const globalPool = globalThis as unknown as { rekodiPool?: Pool };
export const pool = (globalPool.rekodiPool ??= new Pool({
  ...connection(env.DATABASE_URL),
  // Serverless hosts run many copies of the app, so each one keeps few connections and drops them quickly.
  max: process.env.VERCEL ? 3 : 8,
  idleTimeoutMillis: process.env.VERCEL ? 5_000 : 10_000,
  connectionTimeoutMillis: 10_000,
}));
pool.on("error", (err) => console.error("Idle database connection failed:", err.message));

export type Db = Pick<PoolClient, "query">;

export async function rows<T extends QueryResultRow>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

export async function one<T extends QueryResultRow>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T | null> {
  return (await rows<T>(sql, params, db))[0] ?? null;
}

export async function transaction<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Our own database rules raise RKxxx codes with messages written for people. */
export function ruleMessage(err: unknown): string | null {
  const e = err as { code?: string; message?: string };
  return e?.code?.startsWith("RK") ? (e.message ?? null) : null;
}

export async function audit(actor: string, action: string, entity: string, data: object = {}, db: Db = pool) {
  await db.query("insert into rekodi.audit (actor, action, entity, data) values ($1, $2, $3, $4)", [actor, action, entity, data]);
}
