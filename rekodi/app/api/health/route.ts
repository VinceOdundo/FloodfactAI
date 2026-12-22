import { one } from "@/lib/db";
import { env, whatsappLive } from "@/lib/env";
import { MAX_ATTEMPTS } from "@/lib/jobs";
import { llmLive } from "@/lib/llm";
import { transcriptionLive } from "@/lib/media";

export const dynamic = "force-dynamic";

/** For uptime monitors: 503 when the database is down or replies are stuck. */
export async function GET() {
  try {
    const q = (await one<{ stuck: number; dead: number }>(
      `select count(*) filter (where attempts < $1 and run_at < now() - interval '5 minutes')::int as stuck,
              count(*) filter (where attempts >= $1)::int as dead
       from rekodi.jobs where done_at is null`, [MAX_ATTEMPTS]))!;
    const ok = q.stuck === 0;
    return Response.json(
      { ok, queue: q, connected: { whatsapp: whatsappLive() && !!env.WHATSAPP_APP_SECRET, pictures: llmLive(), voice: transcriptionLive() } },
      { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ok: false, error: "Database unavailable" }, { status: 503 });
  }
}
