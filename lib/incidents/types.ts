export type IncidentSeverity = "low" | "medium" | "high" | "critical";
export type IncidentStatus = "open" | "acknowledged" | "investigating" | "mitigating" | "monitoring" | "resolved" | "closed" | "dismissed";
export type IncidentCategory = "workflow_failure" | "source_outage" | "authentication" | "integration_failure" | "data_freshness" | "performance_degradation" | "processing_backlog" | "external_provider_outage" | "business_process_disruption" | "other";
export type IncidentSource = "manual" | "operational_signal" | "workflow_telemetry" | "measurement_source" | "client_report" | "system_monitor";

export type IncidentRelationship = {
  workflowId: string | null; workflowName: string | null;
  sourceId: string | null; sourceName: string | null;
  systemId: string | null; systemName: string | null;
  processId: string | null; processName: string | null;
  areaId: string | null; areaName: string | null;
  metricId: string | null; metricName: string | null;
};

export type IncidentSummary = IncidentRelationship & {
  id: string; organizationId: string; organizationName: string; reference: string;
  title: string; summary: string; severity: IncidentSeverity; status: IncidentStatus;
  category: IncidentCategory; sourceType: IncidentSource; ownerMembershipId: string | null;
  ownerName: string | null; detectedAt: string; resolvedAt: string | null;
  recurrenceCount: number; clientVisible: boolean; latestClientUpdate: IncidentClientUpdate | null;
  demo?: boolean;
};

export type IncidentEvent = { id: string; type: string; summary: string; occurredAt: string; actorName: string | null };
export type IncidentNote = { id: string; type: string; note: string; actorName: string; createdAt: string };
export type IncidentMitigation = { id: string; action: string; reason: string | null; result: string | null; evidenceReference: string | null; actorName: string; occurredAt: string };
export type IncidentClientUpdate = { id: string; type: string; title: string; summary: string; publishedAt: string };
export type IncidentRecovery = { id: string; type: string; summary: string; evidenceReference: string; observedAt: string };
export type IncidentSignal = { id: string; title: string; severity: string; status: string; summary: string; observedAt: string };

export type IncidentDetail = IncidentSummary & {
  internalDescription: string | null; rootCauseStatus: string; rootCauseSummary: string | null;
  events: IncidentEvent[]; notes: IncidentNote[]; mitigations: IncidentMitigation[];
  clientUpdates: IncidentClientUpdate[]; recovery: IncidentRecovery[]; signals: IncidentSignal[];
};

export type IncidentFilters = {
  organizationId?: string; severity?: IncidentSeverity; status?: IncidentStatus;
  ownerId?: string; workflowId?: string; sourceId?: string; processId?: string;
  before?: string;
};

export type IncidentWorkspace = {
  incidents: IncidentSummary[]; organizations: Array<{ id: string; name: string }>;
  selectedOrganizationId: string; owners: Array<{ id: string; name: string }>;
  hasMore: boolean; demo: boolean;
};

export const incidentStatusLabel: Record<IncidentStatus,string> = {
  open: "Open", acknowledged: "Acknowledged", investigating: "Investigating", mitigating: "Mitigating",
  monitoring: "Monitoring", resolved: "Resolved", closed: "Closed", dismissed: "Dismissed",
};

export const incidentSeverityLabel: Record<IncidentSeverity,string> = {
  low: "Low", medium: "Medium", high: "High", critical: "Critical",
};
