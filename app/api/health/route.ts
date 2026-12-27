import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { alertEmailConfiguration } from "@/lib/incidents/email-adapter";
import { isValidCronAuthorization } from "@/lib/measurement-sources/scheduler-protocol";
import { readiness } from "@/lib/operations-health/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (
    !isValidCronAuthorization(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return NextResponse.json({ ok: false }, { status: 401, headers });
  }
  try {
    const config = getSupabasePublicConfig();
    if (!config) throw new Error("Missing config");
    const signal = AbortSignal.timeout(8000);
    const [auth, db] = await Promise.allSettled([
      fetch(new URL("/auth/v1/health", config.url), {
        headers: { apikey: config.key },
        signal,
        cache: "no-store",
        redirect: "error",
      }).then((r) => r.ok),
      createAdminClient()
        .rpc("platform_readiness")
        .abortSignal(signal)
        .throwOnError(),
    ]);
    const state = readiness(
      auth.status === "fulfilled" && auth.value,
      db.status === "fulfilled" ? db.value.data : null,
      Boolean(alertEmailConfiguration()),
    );
    if (!state.ok) console.warn("Platform readiness", state.problems);
    return NextResponse.json(state, { status: state.ok ? 200 : 503, headers });
  } catch {
    console.error("Platform readiness check unavailable");
    return NextResponse.json({ ok: false }, { status: 503, headers });
  }
}
