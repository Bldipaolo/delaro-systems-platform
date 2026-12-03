"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { requireInternalUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";

async function workspace(organizationId: string) {
  const context = await requireInternalUserContext();
  if (!context) throw new Error("An authenticated internal workspace is required.");
  const membership = context.memberships.find((item) => item.organizationId === organizationId && canViewInternalWorkspace(item.role));
  if (!membership) throw new Error("Internal organization access required.");
  const client = await createClient();
  if (!client) throw new Error("Constraint intelligence is unavailable.");
  return client;
}

async function requireHypothesis(organizationId: string, hypothesisId: string) {
  const client = await workspace(organizationId);
  const { data, error } = await client.from("constraint_hypotheses").select("id,status,linked_constraint_id")
    .eq("organization_id", organizationId).eq("id", hypothesisId).maybeSingle();
  if (error || !data) throw new Error("Constraint hypothesis not found in this organization.");
  return { client, hypothesis: data };
}

export async function updateHypothesisStatus(formData: FormData) {
  const input = z.object({
    organizationId: z.string().uuid(),
    hypothesisId: z.string().uuid(),
    status: z.enum(["investigating", "supported", "rejected"]),
  }).parse(Object.fromEntries(formData));
  const { client, hypothesis } = await requireHypothesis(input.organizationId, input.hypothesisId);
  const permitted: Record<string, string[]> = {
    candidate: ["investigating", "rejected"],
    investigating: ["supported", "rejected"],
    supported: ["investigating", "rejected"],
    rejected: ["investigating"],
    confirmed: [],
  };
  if (!permitted[hypothesis.status]?.includes(input.status)) throw new Error("This review transition is not permitted.");
  const { data, error } = await client.from("constraint_hypotheses").update({ status: input.status })
    .eq("organization_id", input.organizationId).eq("id", input.hypothesisId).eq("status", hypothesis.status).select("id").maybeSingle();
  if (error || !data) throw new Error("The hypothesis status could not be updated.");
  revalidatePath("/internal/intelligence/constraints");
}

export async function addHypothesisEvidence(formData: FormData) {
  const input = z.object({
    organizationId: z.string().uuid(),
    hypothesisId: z.string().uuid(),
    kind: z.enum(["supporting", "counterevidence", "unknown", "investigation"]),
    note: z.string().trim().min(3).max(2000),
    verificationState: z.enum(["observed", "verified", "disputed"]),
  }).parse(Object.fromEntries(formData));
  const { client } = await requireHypothesis(input.organizationId, input.hypothesisId);
  const { error } = await client.from("constraint_hypothesis_evidence").insert({
    organization_id: input.organizationId,
    hypothesis_id: input.hypothesisId,
    evidence_kind: input.kind,
    source_type: "analyst_note",
    note: input.note,
    verification_state: input.verificationState,
  });
  if (error) throw new Error("The evidence record could not be added.");
  revalidatePath("/internal/intelligence/constraints");
}

export async function saveHypothesisNotes(formData: FormData) {
  const input = z.object({
    organizationId: z.string().uuid(),
    hypothesisId: z.string().uuid(),
    analystNotes: z.string().trim().max(10000),
  }).parse(Object.fromEntries(formData));
  const { client } = await requireHypothesis(input.organizationId, input.hypothesisId);
  const { data, error } = await client.from("constraint_hypotheses").update({ analyst_notes: input.analystNotes || null })
    .eq("organization_id", input.organizationId).eq("id", input.hypothesisId).select("id").maybeSingle();
  if (error || !data) throw new Error("The analyst notes could not be saved.");
  revalidatePath("/internal/intelligence/constraints");
}

export async function linkExistingConstraint(formData: FormData) {
  const input = z.object({
    organizationId: z.string().uuid(),
    hypothesisId: z.string().uuid(),
    constraintId: z.union([z.string().uuid(), z.literal("")]),
  }).parse(Object.fromEntries(formData));
  const { client, hypothesis } = await requireHypothesis(input.organizationId, input.hypothesisId);
  if (hypothesis.status === "confirmed") throw new Error("A confirmed diagnosis cannot be relinked here.");
  if (input.constraintId) {
    const { data } = await client.from("process_constraints").select("id").eq("organization_id", input.organizationId).eq("id", input.constraintId).maybeSingle();
    if (!data) throw new Error("The selected constraint is not available in this organization.");
  }
  const { data, error } = await client.from("constraint_hypotheses").update({ linked_constraint_id: input.constraintId || null })
    .eq("organization_id", input.organizationId).eq("id", input.hypothesisId).select("id").maybeSingle();
  if (error || !data) throw new Error("The constraint link could not be updated.");
  revalidatePath("/internal/intelligence/constraints");
}

export async function confirmConstraintHypothesis(formData: FormData) {
  const input = z.object({
    organizationId: z.string().uuid(),
    hypothesisId: z.string().uuid(),
    existingConstraintId: z.union([z.string().uuid(), z.literal("")]),
    issueDescription: z.string().trim().min(10).max(2000),
    severity: z.enum(["low", "medium", "high", "critical"]),
    frequency: z.enum(["rare", "occasional", "frequent", "continuous"]),
  }).parse(Object.fromEntries(formData));
  const { client, hypothesis } = await requireHypothesis(input.organizationId, input.hypothesisId);
  if (hypothesis.status !== "supported") throw new Error("The hypothesis must be supported before it can be confirmed.");
  const { error } = await client.rpc("confirm_constraint_hypothesis", {
    target_organization_id: input.organizationId,
    target_hypothesis_id: input.hypothesisId,
    target_existing_constraint_id: input.existingConstraintId || null,
    target_issue_description: input.issueDescription,
    target_severity: input.severity,
    target_frequency: input.frequency,
  });
  if (error) throw new Error("The hypothesis could not be confirmed as a formal constraint.");
  revalidatePath("/internal/intelligence/constraints");
  revalidatePath("/internal/constraints");
  revalidatePath("/operations");
}

const diagnosticScore = z.coerce.number().int().min(1).max(5);

export async function promoteHypothesisToOpportunity(formData: FormData) {
  const input = z.object({
    organizationId: z.string().uuid(),
    hypothesisId: z.string().uuid(),
    title: z.string().trim().min(3).max(160),
    processLabel: z.string().trim().min(2).max(120),
    currentStateProblem: z.string().trim().min(10).max(4000),
    rootCause: z.string().trim().max(4000),
    businessConsequence: z.string().trim().min(10).max(4000),
    evidenceQuality: z.enum(["Low", "Medium", "High"]),
    financialImpact: diagnosticScore,
    frequency: diagnosticScore,
    addressability: diagnosticScore,
    measurementQuality: diagnosticScore,
    strategicLeverage: diagnosticScore,
    implementationDifficulty: diagnosticScore,
    organizationalComplexity: diagnosticScore,
    risk: diagnosticScore,
  }).parse(Object.fromEntries(formData));
  const { client, hypothesis } = await requireHypothesis(input.organizationId, input.hypothesisId);
  if (hypothesis.status !== "confirmed" || !hypothesis.linked_constraint_id) throw new Error("Confirm the formal constraint before creating an opportunity.");
  const { error } = await client.rpc("promote_constraint_hypothesis_to_opportunity", {
    target_organization_id: input.organizationId,
    target_hypothesis_id: input.hypothesisId,
    target_title: input.title,
    target_process_label: input.processLabel,
    target_current_state_problem: input.currentStateProblem,
    target_root_cause: input.rootCause,
    target_business_consequence: input.businessConsequence,
    target_financial_impact: input.financialImpact,
    target_frequency: input.frequency,
    target_addressability: input.addressability,
    target_measurement_quality: input.measurementQuality,
    target_strategic_leverage: input.strategicLeverage,
    target_implementation_difficulty: input.implementationDifficulty,
    target_organizational_complexity: input.organizationalComplexity,
    target_risk: input.risk,
    target_evidence_quality: input.evidenceQuality,
  });
  if (error) throw new Error("The confirmed constraint could not be promoted to an opportunity.");
  revalidatePath("/internal/intelligence/constraints");
  revalidatePath("/internal/constraints");
  revalidatePath("/opportunities");
}
