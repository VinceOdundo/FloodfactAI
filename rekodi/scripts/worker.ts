import { pool } from "@/lib/db";
import { purge } from "@/lib/engine";
import { runJobs } from "@/lib/jobs";
import { ingestHansard } from "@/lib/record";

/** Long-running worker: replies within a second or so, and keeps the archive fresh. */
let running = true;
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => { running = false; });

async function every(ms: number, work: () => Promise<unknown>) {
  while (running) {
    try {
      await work();
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
    }
    for (let waited = 0; running && waited < ms; waited += 1000) await new Promise((r) => setTimeout(r, Math.min(1000, ms)));
  }
}

console.log("Worker started");
Promise.all([
  every(1000, () => runJobs()),
  every(1000, () => runJobs()), // a second lane, so one slow video does not hold up text
  every(60 * 60_000, purge),
  every(6 * 60 * 60_000, () => ingestHansard(5, console.log)),
]).finally(() => pool.end());
