import { publishedPerformance } from "@/lib/data/workflow-performance";
import { workflowSources } from "@/lib/operating/workflow-scope";
import { requireCurrentUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { demoImpactMetrics } from "@/lib/measurement/demo";
import type { EvidenceStatus, ImpactMetric, MeasurementTrustState, MetricObservation } from "@/lib/measurement/types";
import { safeEvidenceUrl } from "@/lib/security/safe-url";

type Row = Record<string, unknown>;
type Client = NonNullable<Awaited<ReturnType<typeof createClient>>>;

async function rows(client: Client, table: string, selection: string, organizationId: string): Promise<Row[]> {
  const { data, error } = await client.from(table).select(selection).eq("organization_id", organizationId);
  if (error) throw new Error(`Unable to load ${table}: ${error.message}`);
  return (data ?? []) as unknown as Row[];
}

function textValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function period(start: unknown, end: unknown): string | null {
  const first = textValue(start);
  const last = textValue(end);
  return first && last ? `${first} – ${last}` : last ?? first;
}

function evidenceStatus(value: unknown): EvidenceStatus {
  return value === "submitted" || value === "verified" || value === "rejected" ? value : "pending";
}

/** Client Impact data. RLS and this mapper both require verified evidence before exposing actuals. */
export async function getClientImpact(workflowId?: string): Promise<ImpactMetric[]> {
  const context = await requireCurrentUserContext();
  if (!context) return workflowId ? [] : demoImpactMetrics;
  const client = await createClient();
  if (!client) throw new Error("Supabase is not configured.");
  const organizationId = context.organization.id;

  const [metrics, baselines, targets, observationRows, evidence, people, systems, measurementSources, sourceMappings] = await Promise.all([
    rows(client, "measurement_metrics", "id,organization_id,initiative_id,process_id,process_step_id,name,description,unit,improvement_direction,source_system_id,measurement_method,cadence,owner_membership_id,confidence_status,client_visible", organizationId),
    rows(client, "metric_baselines", "id,organization_id,metric_id,value,period_start,period_end,source_description,evidence_id,verification_status", organizationId),
    rows(client, "metric_targets", "id,organization_id,metric_id,value,target_date,rationale", organizationId),
    rows(client, "metric_observations", "id,organization_id,metric_id,measured_value,measured_at,period_start,period_end,source_description,source_reference,sample_size,evidence_id,verification_status,measurement_status,client_visible,measurement_source_id,source_mapping_id", organizationId),
    rows(client, "measurement_evidence", "id,organization_id,metric_id,source_type,source_reference,document_url,description,verification_status,client_visible", organizationId),
    rows(client, "operational_people", "id,organization_id,membership_id,display_name,client_visible", organizationId),
    rows(client, "systems", "id,organization_id,name,client_visible", organizationId),
    rows(client, "measurement_sources", "id,organization_id,workflow_id,name,status,health_summary,last_successful_at,last_record_at,client_visible", organizationId),
    rows(client, "measurement_source_mappings", "id,organization_id,source_id,metric_id,status,client_visible", organizationId),
  ]);
  const visibleEvidence = new Map(evidence.filter((item) => item.client_visible === true).map((item) => [item.id, item]));
  const verifiedEvidence = new Map([...visibleEvidence].filter(([, item]) => item.verification_status === "verified"));

  const scope = workflowId ? workflowSources(workflowId, measurementSources, sourceMappings) : null;
  const observations = observationRows.filter(row=>(!scope || scope.accepts(row)) && row.client_visible===true && row.verification_status==="verified" && verifiedEvidence.has(row.evidence_id));
  const visible = metrics.filter(metric => metric.client_visible === true && (!scope || scope.metrics.has(metric.id)));
  // Only the workflow-specific projection can establish a baseline for an individual workflow.
  const references = new Map<string, {value:number; end:string}>();
  if (workflowId) {
    await Promise.all(visible.map(async metric => {
      const data = await publishedPerformance(organizationId, workflowId, String(metric.id));
      if (data?.baseline) references.set(String(metric.id), data.baseline);
    }));
  }
  return visible.map((metric) => {
    const id = String(metric.id);
    const reference = references.get(id);
    const baseline = scope ? undefined : baselines.find((row) => row.metric_id === id && row.verification_status === "verified" && verifiedEvidence.has(row.evidence_id));
    const shared = scope && sourceMappings.some(m => m.metric_id === id && m.status === "active" && m.client_visible === true && !scope.links.includes(m));
    const target = shared ? undefined : targets.find((row) => row.metric_id === id);
    const current = observations
      .filter((row) => row.metric_id === id && row.verification_status === "verified" && verifiedEvidence.has(row.evidence_id))
      .sort((a, b) => String(b.measured_at).localeCompare(String(a.measured_at)))[0];
    const currentEvidence = verifiedEvidence.get(current?.evidence_id);
    const latestObserved = observations.filter((row) => row.metric_id === id && (row.measurement_status === "observed" || row.measurement_status === "verified"))
      .sort((a, b) => String(b.measured_at).localeCompare(String(a.measured_at)))[0];
    const metricObservations: MetricObservation[] = observations
      .filter(row=>row.metric_id===id)
      .map((row) => {
        const itemEvidence = visibleEvidence.get(row.evidence_id);
        return {
          id: String(row.id),
          value: numberValue(row.measured_value) ?? Number.NaN,
          measuredAt: String(row.measured_at),
          periodStart: textValue(row.period_start),
          periodEnd: textValue(row.period_end),
          periodLabel: period(row.period_start, row.period_end),
          source: textValue(row.source_description),
          verificationStatus: evidenceStatus(row.verification_status),
          evidenceStatus: evidenceStatus(itemEvidence?.verification_status),
          evidenceDescription: textValue(itemEvidence?.description) ?? textValue(itemEvidence?.source_reference),
          evidenceUrl: safeEvidenceUrl(itemEvidence?.document_url),
          measurementStatus: (textValue(row.measurement_status) ?? (row.verification_status === "verified" ? "verified" : "unverified")) as MeasurementTrustState,
          sampleSize: numberValue(row.sample_size), sourceReference: textValue(row.source_reference),
        };
      })
      .filter((item) => Number.isFinite(item.value))
      .sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));
    const owner = people.find((person) => person.membership_id === metric.owner_membership_id && person.client_visible === true);
    const system = systems.find((item) => item.id === metric.source_system_id && item.client_visible === true);
    const sourceMapping = (scope?.links ?? sourceMappings).find((item) => item.metric_id === id && item.status === "active" && item.client_visible === true);
    const sourceId = textValue(latestObserved?.measurement_source_id) ?? textValue(sourceMapping?.source_id);
    const measurementSource = measurementSources.find((item) => item.id === sourceId && item.client_visible === true);
    return {
      id, initiativeId: textValue(metric.initiative_id), name: String(metric.name), description: textValue(metric.description),
      unit: String(metric.unit), direction: metric.improvement_direction as ImpactMetric["direction"],
      baselineValue: baseline ? numberValue(baseline.value) : reference?.value ?? null,
      baselinePeriod: baseline ? period(baseline.period_start, baseline.period_end) : reference?.end ?? null,
      baselineStatus: baseline || reference ? "verified" : "pending",
      targetValue: target ? numberValue(target.value) : null, targetDate: textValue(target?.target_date),
      currentValue: current ? numberValue(current.measured_value) : null,
      latestObservedValue: latestObserved ? numberValue(latestObserved.measured_value) : null,
      latestObservedAt: textValue(latestObserved?.measured_at),
      latestObservedStatus: latestObserved ? (textValue(latestObserved.measurement_status) as MeasurementTrustState) : null,
      measurementPeriod: latestObserved ? period(latestObserved.period_start, latestObserved.period_end) : null,
      source: textValue(latestObserved?.source_reference) ?? textValue(latestObserved?.source_description) ?? textValue(system?.name) ?? textValue(baseline?.source_description),
      sourceName: textValue(measurementSource?.name), sourceStatus: (textValue(measurementSource?.status) as ImpactMetric["sourceStatus"]) ?? null,
      sourceHealthSummary: textValue(measurementSource?.health_summary), sourceLastSuccessfulAt: textValue(measurementSource?.last_successful_at),
      sourceLastRecordAt: textValue(measurementSource?.last_record_at),
      measurementMethod: textValue(metric.measurement_method), cadence: textValue(metric.cadence),
      evidenceConfidence: metric.confidence_status as ImpactMetric["evidenceConfidence"],
      evidenceDescription: textValue(currentEvidence?.description) ?? textValue(currentEvidence?.source_reference),
      evidenceUrl: safeEvidenceUrl(currentEvidence?.document_url), lastMeasuredAt: textValue(current?.measured_at),
      ownerName: textValue(owner?.display_name), observations: metricObservations, demo: false,
    };
  });
}
