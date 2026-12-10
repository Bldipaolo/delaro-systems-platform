"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireInternalUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { createMetricIntegrationToken } from "@/lib/measurement/ingestion";

const optionalUuid = z.union([z.string().uuid(), z.literal("")]);
const amount = z.string().trim().regex(/^-?\d+(?:\.\d+)?$/).transform(Number).pipe(z.number().finite());

async function workspace() {
  const context = await requireInternalUserContext();
  if (!context) throw new Error("An authenticated internal workspace is required.");
  const client = await createClient();
  if (!client) throw new Error("The workspace is unavailable.");
  return { client, organizationId: context.organization.id, membershipId: context.membership.id };
}

function refresh() {
  revalidatePath("/measurement"); revalidatePath("/internal/evidence");
  revalidatePath("/impact"); revalidatePath("/internal/value-realization");
}

export async function saveMetric(formData: FormData) {
  const input = z.object({
    name: z.string().trim().min(2).max(160), description: z.string().trim().max(2000),
    unit: z.string().trim().min(1).max(40), improvementDirection: z.enum(["increase","decrease","target"]),
    metricType: z.enum(["duration","percentage","count","currency","rate","ratio","other"]),
    processId: optionalUuid, initiativeId: optionalUuid,
    measurementMethod: z.string().trim().max(2000), cadence: z.string().trim().max(120),
    clientVisible: z.string().optional(), autoPublishObservations: z.string().optional(),
  }).parse(Object.fromEntries(formData));
  if (!input.processId && !input.initiativeId) throw new Error("Link the measure to a process or improvement.");
  const { client, organizationId, membershipId } = await workspace();
  const { error } = await client.from("measurement_metrics").insert({
    organization_id: organizationId, name: input.name, description: input.description || null, unit: input.unit,
    improvement_direction: input.improvementDirection,
    metric_type: input.metricType,
    process_id: input.processId || null, initiative_id: input.initiativeId || null,
    measurement_method: input.measurementMethod || null, cadence: input.cadence || null,
    owner_membership_id: membershipId, client_visible: input.clientVisible === "on",
    auto_publish_observations: input.autoPublishObservations === "on",
  });
  if (error) { console.error("Metric save failed", { code: error.code }); throw new Error("Unable to save this metric."); }
  refresh();
}

export async function submitMetricEvidence(formData: FormData) {
  const input = z.object({
    metricId: z.string().uuid(), sourceType: z.enum(["system_export","document","manual_record","audit","other"]),
    sourceReference: z.string().trim().min(3).max(1000),
    description: z.string().trim().max(4000), clientVisible: z.string().optional(),
  }).parse(Object.fromEntries(formData));
  const { client, organizationId } = await workspace();
  const { data: metric } = await client.from("measurement_metrics").select("id")
    .eq("organization_id", organizationId).eq("id", input.metricId).maybeSingle();
  if (!metric) throw new Error("Metric not found in this organization.");
  const { error } = await client.from("measurement_evidence").insert({
    organization_id: organizationId, metric_id: input.metricId, source_type: input.sourceType,
    source_reference: input.sourceReference, description: input.description || null,
    client_visible: input.clientVisible === "on", verification_status: "submitted",
  });
  if (error) { console.error("Metric evidence submit failed", { code: error.code }); throw new Error("Unable to submit this evidence."); }
  refresh();
}

export async function saveMetricTarget(formData: FormData) {
  const input = z.object({
    metricId: z.string().uuid(), value: amount, targetDate: z.union([z.string().date(),z.literal("")]),
    rationale: z.string().trim().max(2000),
  }).parse(Object.fromEntries(formData));
  const { client, organizationId, membershipId } = await workspace();
  const { data: metric } = await client.from("measurement_metrics").select("id")
    .eq("organization_id", organizationId).eq("id", input.metricId).maybeSingle();
  if (!metric) throw new Error("Metric not found in this organization.");
  const { error } = await client.from("metric_targets").upsert({
    organization_id: organizationId, metric_id: input.metricId, value: input.value,
    target_date: input.targetDate || null, rationale: input.rationale || null, set_by_membership_id: membershipId,
  }, { onConflict: "organization_id,metric_id" });
  if (error) { console.error("Target save failed", { code: error.code }); throw new Error("Unable to save this target."); }
  refresh();
}

export async function submitMetricBaseline(formData: FormData) {
  const input = z.object({
    metricId: z.string().uuid(), value: amount, evidenceId: z.string().uuid(),
    periodStart: z.union([z.string().date(),z.literal("")]), periodEnd: z.union([z.string().date(),z.literal("")]),
    sourceDescription: z.string().trim().max(2000),
  }).parse(Object.fromEntries(formData));
  const { client, organizationId } = await workspace();
  const { data: evidence } = await client.from("measurement_evidence").select("id")
    .eq("organization_id", organizationId).eq("metric_id", input.metricId).eq("id", input.evidenceId).maybeSingle();
  if (!evidence) throw new Error("Select evidence for this metric.");
  const { error } = await client.from("metric_baselines").insert({
    organization_id: organizationId, metric_id: input.metricId, value: input.value,
    period_start: input.periodStart || null, period_end: input.periodEnd || null,
    evidence_id: input.evidenceId, source_description: input.sourceDescription || null,
    verification_status: "submitted", statistic_used: "manual",
  });
  if (error) { console.error("Baseline submit failed", { code: error.code }); throw new Error("Unable to submit this baseline. A verified baseline cannot be replaced."); }
  refresh();
}

export async function submitMetricObservation(formData: FormData) {
  const input = z.object({
    metricId: z.string().uuid(), value: amount, evidenceId: z.string().uuid(),
    periodStart: z.union([z.string().date(),z.literal("")]), periodEnd: z.union([z.string().date(),z.literal("")]),
    sourceDescription: z.string().trim().max(2000),
  }).parse(Object.fromEntries(formData));
  const { client, organizationId, membershipId } = await workspace();
  const { data: evidence } = await client.from("measurement_evidence").select("id")
    .eq("organization_id", organizationId).eq("metric_id", input.metricId).eq("id", input.evidenceId).maybeSingle();
  if (!evidence) throw new Error("Select evidence for this metric.");
  const { error } = await client.from("metric_observations").insert({
    organization_id: organizationId, metric_id: input.metricId, measured_value: input.value,
    measured_at: new Date().toISOString(), period_start: input.periodStart || null,
    period_end: input.periodEnd || null, source_description: input.sourceDescription || null,
    evidence_id: input.evidenceId, entered_by_membership_id: membershipId, verification_status: "submitted",
  });
  if (error) { console.error("Observation submit failed", { code: error.code }); throw new Error("Unable to submit this observation."); }
  refresh();
}

export async function reviewMetricResult(formData: FormData) {
  const input = z.object({
    kind: z.enum(["baseline","observation"]), id: z.string().uuid(),
    outcome: z.enum(["verified","rejected"]),
  }).parse(Object.fromEntries(formData));
  const { client, organizationId } = await workspace();
  const table = input.kind === "baseline" ? "metric_baselines" : "metric_observations";
  if (input.kind === "observation" && input.outcome === "verified") {
    const { data: candidate, error: candidateError } = await client.from("metric_observations")
      .select("observation_classification").eq("organization_id", organizationId).eq("id", input.id).maybeSingle();
    if (candidateError || !candidate) throw new Error("This observation is unavailable.");
    if (["synthetic_connectivity", "controlled_internal"].includes(candidate.observation_classification)) {
      throw new Error("Connectivity checks and controlled internal observations cannot be verified as business results.");
    }
  }
  const { data, error } = await client.from(table).update({ verification_status: input.outcome })
    .eq("organization_id", organizationId).eq("id", input.id)
    .in("verification_status", ["pending","submitted"]).select("id").maybeSingle();
  if (error) { console.error("Measurement review failed", { table, code: error.code }); throw new Error("Unable to review this result. Check that its evidence is verified and client-visible."); }
  if (!data) throw new Error("This result is no longer awaiting review.");
  refresh();
}

export type MetricCredentialState = { token: string | null; error: string | null };

export async function saveMeasurementSpecification(formData: FormData) {
  const input = z.object({
    metricId: z.string().uuid(), workflowId: z.string().uuid(),
    specKey: z.string().trim().regex(/^[a-z][a-z0-9-]{2,63}$/), name: z.string().trim().min(2).max(160),
    description: z.string().trim().max(2000), measurementKind: z.enum(["duration","count","rate","percentage","currency","quantity","binary","ratio"]),
    metricRole: z.enum(["system_health","workflow_performance","process_performance","business_outcome","economic_outcome"]),
    measurementBasis: z.string().trim().min(3).max(1000), startBoundary: z.string().trim().max(1000), completionBoundary: z.string().trim().max(1000),
    expectedSampleSize: z.coerce.number().int().positive().max(1_000_000), expectedAggregation: z.string().trim().min(1).max(160),
    provenancePolicy: z.enum(["legacy_compatible","strict_production"]), minimumBaselineSampleCount: z.coerce.number().int().min(2).max(10_000),
    baselineStatistic: z.enum(["median","mean","latest"]), workflowVersionPolicy: z.enum(["not_required","warn_on_change","require_consistent"]),
    strictAcknowledgement: z.string().optional(),
  }).parse(Object.fromEntries(formData));
  if (input.measurementKind === "duration" && (!input.startBoundary || !input.completionBoundary)) throw new Error("Duration measures require explicit start and completion boundaries.");
  if (input.provenancePolicy === "strict_production" && input.strictAcknowledgement !== "on") throw new Error("Confirm that strict provenance instrumentation is already configured.");
  const { client, organizationId, membershipId } = await workspace();
  const [{ data: metric }, { data: link }, { data: source }] = await Promise.all([
    client.from("measurement_metrics").select("id,unit").eq("organization_id", organizationId).eq("id", input.metricId).maybeSingle(),
    client.from("workflow_metrics").select("workflow_id").eq("organization_id", organizationId).eq("workflow_id", input.workflowId).eq("metric_id", input.metricId).maybeSingle(),
    client.from("measurement_sources").select("id").eq("organization_id", organizationId).eq("workflow_id", input.workflowId).neq("status", "disabled").order("created_at").limit(1).maybeSingle(),
  ]);
  if (!metric || !link) throw new Error("The workflow must be linked to this metric.");
  const { error } = await client.from("measurement_specifications").insert({
    organization_id: organizationId, metric_id: input.metricId, workflow_id: input.workflowId,
    measurement_source_id: source?.id ?? null, spec_key: input.specKey, name: input.name, description: input.description || null,
    measurement_kind: input.measurementKind, canonical_unit: metric.unit, metric_role: input.metricRole,
    measurement_basis: input.measurementBasis, start_boundary_description: input.startBoundary || null,
    completion_boundary_description: input.completionBoundary || null, expected_sample_size: input.expectedSampleSize,
    expected_aggregation: input.expectedAggregation, provenance_mode: input.measurementKind === "duration" ? "explicit_boundaries" : "reported_value",
    provenance_policy: input.provenancePolicy, minimum_baseline_sample_count: input.minimumBaselineSampleCount,
    baseline_statistic: input.baselineStatistic, workflow_version_policy: input.workflowVersionPolicy,
    stage5_eligible: true, definition_version: 1, status: "active", created_by_membership_id: membershipId,
  });
  if (error) { console.error("Measurement specification save failed", { code: error.code }); throw new Error("Unable to save this specification. Retire or version the existing active specification first."); }
  refresh();
}

export async function generateBaselineCandidate(formData: FormData) {
  const input = z.object({ specificationId: z.string().uuid() }).parse(Object.fromEntries(formData));
  const { client } = await workspace();
  const { error } = await client.rpc("generate_metric_baseline_candidate", { target_specification_id: input.specificationId });
  if (error) {
    if (error.code === "23514" || error.message.includes("Insufficient representative evidence")) throw new Error("Insufficient representative evidence. Continue collecting normal live activity.");
    throw new Error("Unable to generate a baseline candidate.");
  }
  refresh();
}

export async function reviewBaselineCandidate(formData: FormData) {
  const input = z.object({
    candidateId: z.string().uuid(), outcome: z.enum(["verified","rejected","more_data_required"]),
    evidenceId: optionalUuid, reviewNotes: z.string().trim().max(2000),
  }).parse(Object.fromEntries(formData));
  if (input.outcome === "verified" && !input.evidenceId) throw new Error("Choose verified published evidence before approving the baseline.");
  const { client } = await workspace();
  const { error } = await client.rpc("review_metric_baseline_candidate", {
    target_candidate_id: input.candidateId, review_outcome: input.outcome,
    target_evidence_id: input.evidenceId || null, review_comment: input.reviewNotes || null,
  });
  if (error) { console.error("Baseline candidate review failed", { code: error.code }); throw new Error("Unable to complete baseline review. Confirm evidence, source health, and sample sufficiency."); }
  refresh();
}

export async function excludeMetricObservation(formData: FormData) {
  const input = z.object({
    observationId: z.string().uuid(), metricId: z.string().uuid(), specificationId: optionalUuid,
    reason: z.enum(["instrumentation_failure","duplicate","known_nonrepresentative","corrupted_boundaries"]),
    explanation: z.string().trim().min(3).max(2000),
  }).parse(Object.fromEntries(formData));
  const { client, organizationId, membershipId } = await workspace();
  const { error } = await client.from("metric_observation_exclusions").insert({
    organization_id: organizationId, metric_id: input.metricId, observation_id: input.observationId,
    measurement_specification_id: input.specificationId || null, reason: input.reason,
    explanation: input.explanation, excluded_by_membership_id: membershipId,
  });
  if (error) { console.error("Observation exclusion failed", { code: error.code }); throw new Error("Unable to record this exclusion."); }
  refresh();
}

export async function rotateMetricCredential(_: MetricCredentialState, formData: FormData): Promise<MetricCredentialState> {
  const parsed = z.object({
    metricId: z.string().uuid(), workflowId: optionalUuid, specificationId: optionalUuid,
    label: z.string().trim().min(2).max(160), rateLimit: z.coerce.number().int().min(1).max(600),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { token: null, error: "Review the metric reporter settings." };
  const { client, organizationId } = await workspace();
  const { data: metric } = await client.from("measurement_metrics").select("id").eq("organization_id", organizationId).eq("id", parsed.data.metricId).maybeSingle();
  if (!metric) return { token: null, error: "Metric not found in this organization." };
  const credential = createMetricIntegrationToken();
  const credentialArgs = {
    target_metric_id: parsed.data.metricId, target_workflow_id: parsed.data.workflowId || null,
    new_credential_id: credential.credentialId, new_secret_hash: credential.secretHash,
    new_token_hint: credential.tokenHint, credential_label: parsed.data.label, credential_rate_limit: parsed.data.rateLimit,
  };
  const { error } = parsed.data.specificationId
    ? await client.rpc("rotate_metric_ingestion_credential_v2", { ...credentialArgs, target_specification_id: parsed.data.specificationId })
    : await client.rpc("rotate_metric_ingestion_credential", credentialArgs);
  if (error) { console.error("Metric credential rotation failed", { code: error.code }); return { token: null, error: "Unable to create this scoped reporting credential." }; }
  revalidatePath("/measurement");
  return { token: credential.token, error: null };
}
