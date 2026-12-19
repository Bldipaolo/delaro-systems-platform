import type { WorkspaceAnalytics } from "./analytics.ts";
import { selectedWorkflowIds } from "./workflow-selection.ts";
import { workflowScope } from "./workflow-scope.ts";
import { clientPeriodValue } from "./workflow-value.ts";

type Workspace = { id: string; name: string; analytics: WorkspaceAnalytics };

// Call only with the server-authorized portfolio. Client names are labels, never keys.
export function internalSelection<T extends Workspace>(
  clients: T[],
  client?: string,
  workflows?: string | string[],
) {
  const eligible = clients.filter((c) => !client || c.id === client);
  const options = eligible.flatMap((c) =>
    c.analytics.flows.map((f) => ({
      id: f.id,
      name: c.name + " · " + f.name,
    })),
  );
  const ids = selectedWorkflowIds(options, workflows);
  const param = workflows === undefined ? undefined : ids.join(",") || "none";
  // An explicit filter excludes unassigned and shared results, even on stale links.
  const selected =
    workflows === undefined
      ? eligible
      : eligible.flatMap((c) => {
          const analytics = workflowScope(c.analytics, ids);
          return analytics.flows.length ? [{ ...c, analytics }] : [];
        });
  return { options, ids, selected, param };
}

export function internalPeriodValue(clients: Workspace[], start: string, end: string, days: number) {
  const reporting = clients.filter(
    (c) => c.analytics.amounts.length || c.analytics.flows.some((f) => f.estimate),
  );
  if (reporting.length === 1) {
    const client = reporting[0];
    const value = clientPeriodValue(client.analytics, start, end, days + " days");
    return clients.length === 1 ? value : { value: value.value, note: client.name + " · " + value.note };
  }
  // Never add estimates or realized amounts across different clients.
  return reporting.length
    ? { value: reporting.length + " clients", note: "See individual values below" }
    : { value: "Pending", note: "No live rates or verified value" };
}
