import { purge } from "@/lib/engine";
import { runJobs } from "@/lib/jobs";
import { isCron } from "@/lib/request";

export const maxDuration = 120;

/** Every minute, when no worker process is running: retries, then clean-up. */
export async function GET(req: Request) {
  if (!isCron(req)) return new Response("Unauthorized", { status: 401 });
  const jobs = await runJobs(50);
  await purge();
  return Response.json({ jobs });
}
