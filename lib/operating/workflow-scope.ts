import type { WorkspaceAnalytics } from "./analytics.ts";

// Select only from the server-authorized workspace. Empty selections stay empty.
// Unattributed/shared benefits and workspace-wide issues belong on the overview.
export function workflowScope(data: WorkspaceAnalytics, ids: readonly string[]): WorkspaceAnalytics {
  const selected = new Set(ids);
  const flows = data.flows.filter(f => selected.has(f.id));
  const allowed = new Set(flows.map(f => f.id));
  return {
    month: data.month,
    flows,
    issues: flows.reduce((sum, flow) => sum + flow.issues, 0),
    amounts: data.amounts.filter(a => a.workflow !== null && allowed.has(a.workflow)),
    time: data.time.filter(t => allowed.has(t.workflow)),
  };
}

export function workflowModels<T extends {valid: boolean; workflowIds?: string[]}>(models: T[], id: string) {
  return models.filter(m => m.valid && m.workflowIds?.length === 1 && m.workflowIds[0] === id);
}

// A metric can be mapped to several workflows. Its ID alone cannot attribute a reading.
type Row = Record<string, unknown>;
export function workflowSources(workflow: string, sources: Row[], mappings: Row[]) {
  const ids = new Set(sources.filter(s => s.workflow_id === workflow && s.client_visible === true).map(s => s.id));
  const links = mappings.filter(m => ids.has(m.source_id) && m.status === "active" && m.client_visible === true);
  const byId = new Map(links.map(m => [m.id, m]));
  return {
    links,
    metrics: new Set(links.map(m => m.metric_id)),
    accepts(row: Row) {
      const link = byId.get(row.source_mapping_id);
      return !!link && link.metric_id === row.metric_id && link.source_id === row.measurement_source_id;
    },
  };
}
