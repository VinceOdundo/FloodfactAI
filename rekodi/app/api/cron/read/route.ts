import { extractClaims } from "@/lib/llm";
import { readClaim } from "@/lib/reading";
import { isCron } from "@/lib/request";

export const maxDuration = 300; // an AI answer can take two minutes

/** For testing the AI: `?q=a claim` returns its answer, or the error, and saves nothing. */
export async function GET(req: Request) {
  if (!isCron(req)) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 1000);
  if (!q) return Response.json({ error: "Add ?q=" }, { status: 400 });
  const start = Date.now();
  try {
    const [claim] = await extractClaims(q);
    const reading = await readClaim(q, claim?.english);
    return Response.json({ claim, reading, seconds: Math.round((Date.now() - start) / 1000) });
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message.slice(0, 500) : String(err) }, { status: 502 });
  }
}
