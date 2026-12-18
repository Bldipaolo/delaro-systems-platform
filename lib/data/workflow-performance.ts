import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ClientWorkflowDetail } from "@/lib/workflow-observability/types";

// Deduplicate references used by chart, evidence and economic inputs within this request.
export const publishedPerformance = cache(async (org: string, workflow: string, metric: string) => {
  const db = await createClient();
  if (!db) throw new Error("Workflow performance unavailable.");
  const {data} = await db.rpc("published_workflow_performance", {org, workflow, metric}).throwOnError();
  return data ? { ...data, metricId: metric } as NonNullable<ClientWorkflowDetail["publishedPerformance"]> : null;
});
