import { NextResponse } from "next/server";
import { isValidCronAuthorization } from "@/lib/measurement-sources/scheduler-protocol";
import { runScheduledMeasurementSyncs } from "@/lib/measurement-sources/scheduler";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json(
      { ok: false, error: "Scheduler is not configured." },
      { status: 503 },
    );
  }
  if (
    !isValidCronAuthorization(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }
  try {
    const outcomes = await runScheduledMeasurementSyncs();
    const ok = outcomes.every((item) => item.status === "succeeded");
    if (!ok) console.warn("Scheduled measurement sync incomplete");
    return NextResponse.json(
      {
        ok,
        claimed: outcomes.length,
        succeeded: outcomes.filter((item) => item.status === "succeeded")
          .length,
      },
      { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    console.error("Measurement source scheduler failed");
    return NextResponse.json(
      {
        ok: false,
        error: "Measurement synchronization could not be completed.",
      },
      { status: 503 },
    );
  }
}
