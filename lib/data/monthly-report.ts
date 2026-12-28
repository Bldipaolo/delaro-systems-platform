import { requireCurrentUserContext } from "@/lib/auth/context";
import { demoOverview } from "@/lib/domain";
import { createClient } from "@/lib/supabase/server";
import { clientAnalytics } from "./workspace-analytics";
import { getClientIncidents } from "./incidents";
import { getClientImplementations } from "./implementations";
import { monthlyReport, reportPeriod, type Period, type ReportInputs } from "@/lib/reports/monthly";
import type { Day, WorkspaceAnalytics } from "@/lib/operating/analytics";

type Database = NonNullable<Awaited<ReturnType<typeof createClient>>>;
const pageSize = 500;
async function pages<T>(load: (from: number, to: number) => Promise<T[]>, consume: (item: T) => void) {
  for (let from = 0; ; from += pageSize) {
    const records = await load(from, from + pageSize - 1);
    records.forEach(consume);
    if (records.length < pageSize) return;
  }
}

// Older daily counts are collapsed into a single undated bucket by workspace_analytics.
// Rebuild just the selected UTC month, without reading event payloads or private names.
async function historicalRuns(db: Database, org: string, period: Period, data: WorkspaceAnalytics) {
  const buckets = new Map(data.flows.map((f) => [f.id, new Map<string, Day>()]));
  if (!buckets.size) return data;
  await pages(
    async (from, to) =>
      (
        await db
          .from("workflow_executions")
          .select("workflow_id,last_event_at,status")
          .eq("organization_id", org)
          .gte("last_event_at", period.start + "T00:00:00Z")
          .lt("last_event_at", period.until + "T00:00:00Z")
          .order("last_event_at")
          .order("id")
          .range(from, to)
          .throwOnError()
      ).data,
    (row) => {
      const days = buckets.get(row.workflow_id);
      if (!days) return;
      const day = new Date(row.last_event_at).toISOString().slice(0, 10);
      const d = days.get(day) ?? { day, runs: 0, ok: 0, failed: 0 };
      d.runs++;
      if (row.status === "successful") d.ok++;
      if (row.status === "failed") d.failed++;
      days.set(day, d);
    },
  );
  return {
    ...data,
    flows: data.flows.map((f) => ({ ...f, days: Array.from(buckets.get(f.id)!.values()) })),
  };
}

const utcDay = (stamp: string) => new Date(stamp).toISOString().slice(0, 10);
async function publishedRecords(db: Database, org: string, period: Period) {
  const issues: ReportInputs["issues"] = [];
  const deliveries: ReportInputs["deliveries"] = [];
  const fromTime = period.start + "T00:00:00Z",
    until = period.until + "T00:00:00Z";
  await Promise.all([
    pages(
      async (from, to) =>
        (
          await db
            .from("client_incidents")
            .select("title,started_at,resolved_at")
            .eq("organization_id", org)
            .neq("status", "dismissed")
            .or(
              `and(started_at.gte.${fromTime},started_at.lt.${until}),and(resolved_at.gte.${fromTime},resolved_at.lt.${until})`,
            )
            .order("started_at")
            .order("incident_id")
            .range(from, to)
            .throwOnError()
        ).data,
      (row) =>
        issues.push({
          title: row.title,
          started: utcDay(row.started_at),
          resolved: row.resolved_at ? utcDay(row.resolved_at) : null,
        }),
    ),
    pages(
      async (from, to) =>
        (
          await db
            .from("implementations")
            .select("name,actual_deployment_date,initiatives!inner(client_visible)")
            .eq("organization_id", org)
            .eq("client_visible", true)
            .eq("initiatives.client_visible", true)
            .gte("actual_deployment_date", period.start)
            .lt("actual_deployment_date", period.until)
            .order("actual_deployment_date")
            .order("id")
            .range(from, to)
            .throwOnError()
        ).data,
      (row) => deliveries.push({ name: row.name, date: row.actual_deployment_date }),
    ),
  ]);
  return { issues, deliveries };
}

export async function loadMonthlyReport(requested?: string) {
  const ctx = await requireCurrentUserContext();
  const generated = new Date().toISOString();
  const today = generated.slice(0, 10);
  const period = reportPeriod(requested, today);
  if (!period) return null;
  if (!ctx) {
    const [analytics, incidents, implementations] = await Promise.all([
      clientAnalytics(),
      getClientIncidents({ includeClosed: true }),
      getClientImplementations(),
    ]);
    return monthlyReport(
      {
        organization: demoOverview.organizationName,
        demo: true,
        analytics,
        issues: incidents
          .filter((i) => i.status !== "dismissed")
          .map((i) => ({
            title: i.title,
            started: utcDay(i.detectedAt),
            resolved: i.resolvedAt ? utcDay(i.resolvedAt) : null,
          })),
        deliveries: [...implementations.values()]
          .flat()
          .flatMap((i) =>
            i.actualDeploymentDate ? [{ name: i.name, date: i.actualDeploymentDate }] : [],
          ),
      },
      period,
      generated,
    );
  }
  const db = await createClient();
  if (!db) throw new Error("The reporting service is unavailable.");
  const org = ctx.organization.id;
  const [analytics, records] = await Promise.all([
    clientAnalytics().then((data) =>
      Date.parse(today) - Date.parse(period.start) >= 90 * 86400000
        ? historicalRuns(db, org, period, data)
        : data,
    ),
    publishedRecords(db, org, period),
  ]);
  return monthlyReport(
    { organization: ctx.organization.name, demo: !!ctx.organization.demoMode, analytics, ...records },
    period,
    generated,
  );
}
