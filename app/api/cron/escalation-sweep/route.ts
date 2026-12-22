import { NextResponse } from "next/server";
import { env, isDemoMode } from "@/lib/config/env";
import { runEscalationSweep } from "@/lib/data/escalation-sweep";

/** Invoked on a schedule. See .github/workflows/escalation-sweep.yml. */
export async function GET(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const checkedAt = new Date().toISOString();
  if (isDemoMode()) return NextResponse.json({ checkedAt, breached: 0, note: "demo mode, nothing to do" });
  try {
    return NextResponse.json({ checkedAt, ...(await runEscalationSweep("escalation-sweep-cron")) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Sweep failed" }, { status: 500 });
  }
}
