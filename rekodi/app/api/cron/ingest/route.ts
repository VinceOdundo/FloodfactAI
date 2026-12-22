import { ingestHansard } from "@/lib/record";
import { isCron } from "@/lib/request";

export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isCron(req)) return new Response("Unauthorized", { status: 401 });
  const log: string[] = [];
  const saved = await ingestHansard(5, (line) => log.push(line));
  return Response.json({ saved, log });
}
