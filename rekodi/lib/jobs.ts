import "server-only";
import { one, pool, rows, type Db } from "@/lib/db";

export type JobKind = "handle" | "send" | "updates";
export interface Job { id: number; kind: JobKind; payload: Record<string, unknown>; attempts: number }
export const MAX_ATTEMPTS = 5;

export async function enqueue(kind: JobKind, payload: object, db: Db = pool) {
  await db.query("insert into rekodi.jobs (kind, payload) values ($1, $2)", [kind, payload]);
}

/** SKIP LOCKED lets any number of workers share the queue. A lock older than five minutes means its worker died. */
const take = () =>
  one<Job>(
    `update rekodi.jobs set locked_at = now(), attempts = attempts + 1 where id = (
       select id from rekodi.jobs
       where done_at is null and attempts < $1 and run_at <= now()
         and (locked_at is null or locked_at < now() - interval '5 minutes')
       order by run_at, id for update skip locked limit 1)
     returning id, kind, payload, attempts`,
    [MAX_ATTEMPTS]
  );

export async function runJobs(max = 25): Promise<number> {
  // Loaded late because the engine also enqueues jobs.
  const { perform, giveUp } = await import("@/lib/engine");
  let done = 0;
  while (done < max) {
    const job = await take();
    if (!job) break;
    done++;
    try {
      await perform(job);
      await pool.query("update rekodi.jobs set done_at = now(), locked_at = null, error = null where id = $1", [job.id]);
    } catch (err) {
      const message = err instanceof Error ? err.message.slice(0, 500) : "Unknown error";
      console.error(`Job ${job.id} (${job.kind}) failed, attempt ${job.attempts}:`, message);
      await pool.query(
        "update rekodi.jobs set locked_at = null, error = $2, run_at = now() + make_interval(secs => 5 * 4 ^ ($3::int - 1)) where id = $1",
        [job.id, message, job.attempts]);
      if (job.attempts >= MAX_ATTEMPTS) await giveUp(job).catch((e) => console.error("Could not hand over a failed job:", e));
    }
  }
  return done;
}

/** Counts a hit and says whether the caller is over the limit for the last hour. */
export async function overLimit(key: string, max: number): Promise<boolean> {
  const [row] = await rows<{ n: number }>(
    `with hit as (insert into rekodi.rate_hits (key) values ($1))
     select count(*)::int as n from rekodi.rate_hits where key = $1 and at > now() - interval '1 hour'`, [key]);
  return (row?.n ?? 0) >= max;
}
