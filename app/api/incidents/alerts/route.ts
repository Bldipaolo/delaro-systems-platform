import { NextResponse } from "next/server";
import { isValidCronAuthorization } from "@/lib/measurement-sources/scheduler-protocol";
import { runIncidentAlertCycle } from "@/lib/incidents/alert-delivery";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "Scheduler is not configured." }, { status: 503 });
  }
  if (!isValidCronAuthorization(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  try {
    const outcomes = await runIncidentAlertCycle();
    return NextResponse.json({
      ok: true,
      claimed: outcomes.length,
      delivered: outcomes.filter((item) => item.outcome === "delivered").length,
      deferred: outcomes.filter((item) => item.outcome === "deferred").length,
      failed: outcomes.filter((item) => item.outcome === "failed").length,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Incident alert cycle failed", { error: error instanceof Error ? error.message : "unknown" });
    return NextResponse.json({ ok: false, error: "Incident alerts could not be processed." }, { status: 503 });
  }
}
