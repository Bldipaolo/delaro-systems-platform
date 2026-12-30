import { executionWindow, type Flow } from "./analytics.ts";

// Resolve URL choices only against this client's authorized workflows. An explicit
// empty or stale selection must never expand back to the full workspace.
export function selectedWorkflowIds(flows: Pick<Flow, "id">[], query?: string | string[]) {
  if (query === undefined) return flows.map((flow) => flow.id);
  const requested = new Set((Array.isArray(query) ? query : [query]).flatMap((s) => s.split(",")));
  return flows.filter((flow) => requested.has(flow.id)).map((flow) => flow.id);
}

export function workflowSelectionParam(ids: string[], total: number) {
  return ids.length === total ? undefined : ids.join(",") || "none";
}

export function workflowFilterQuery(current: string, ids: string[], total: number) {
  const query = new URLSearchParams(current);
  query.delete("forClient");
  const value = workflowSelectionParam(ids, total);
  if (value === undefined) query.delete("workflows");
  else query.set("workflows", value);
  return query.toString();
}

export function dailyVolumePeak(flows: Flow[], range: number, end: string) {
  let peak = 0;
  for (const flow of flows) {
    const { points } = executionWindow([flow], range, end, true);
    for (const point of points) peak = Math.max(peak, point.runs);
  }
  return peak;
}
