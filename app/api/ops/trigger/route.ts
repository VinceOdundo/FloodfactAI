import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config/env";
import { getRainfallEvidence } from "@/lib/providers/weather-openmeteo";
import { getFloodRiskEvidence } from "@/lib/providers/flood-risk-arcgis";
import { getRiverLevelEvidence } from "@/lib/providers/river-level";
import { runEscalationSweep } from "@/lib/data/escalation-sweep";

/**
 * Internal ops action endpoint for the admin dashboard.
 * Requires an active admin session (session cookie), not a cron secret.
 *
 * POST /api/ops/trigger?action=health-check
 * POST /api/ops/trigger?action=escalation-sweep
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const action = url.searchParams.get("action");

  if (action === "health-check") {
    if (isDemoMode()) {
      // Return simulated probe results in demo mode
      return NextResponse.json({
        ok: true,
        checkedAt: new Date().toISOString(),
        results: {
          open_meteo: "ok",
          arcgis_flood_risk: "ok",
          river_level: "down",
          llm_anthropic: "ok",
          embeddings_voyage: "ok",
          whatsapp: "ok",
          sms_africastalking: "ok",
        },
        note: "demo mode — sandbox probes simulated",
      });
    }

    const TEST_POINT = { lat: -1.3152004, lon: 36.8820407 };
    const [rainfall, riskZone, river] = await Promise.allSettled([
      getRainfallEvidence(TEST_POINT),
      getFloodRiskEvidence(TEST_POINT),
      getRiverLevelEvidence(TEST_POINT),
    ]);

    return NextResponse.json({
      ok: true,
      checkedAt: new Date().toISOString(),
      results: {
        open_meteo: rainfall.status === "fulfilled" ? rainfall.value.quality : "error",
        arcgis_flood_risk: riskZone.status === "fulfilled" ? riskZone.value.quality : "error",
        river_level: river.status === "fulfilled" ? river.value.quality : "error",
      },
    });
  }

  if (action === "escalation-sweep") {
    if (isDemoMode()) {
      return NextResponse.json({
        ok: true,
        checkedAt: new Date().toISOString(),
        openTotal: 1,
        breachedTotal: 0,
        newlyFlagged: 0,
        note: "demo mode — no-op",
      });
    }

    try {
      const result = await runEscalationSweep("admin-dashboard-trigger");
      return NextResponse.json({ ok: true, checkedAt: new Date().toISOString(), ...result });
    } catch (error) {
      return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Sweep failed" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
}
