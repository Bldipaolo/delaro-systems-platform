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
