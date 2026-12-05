"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { requireInternalUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";

const uuid=z.string().uuid();
const text=(min:number,max:number)=>z.string().trim().min(min).max(max);

async function internalClient(organizationId:string){
  const context=await requireInternalUserContext();
  if(!context||!context.memberships.some((membership)=>membership.organizationId===organizationId&&canViewInternalWorkspace(membership.role))) throw new Error("Internal organization access required.");
  const client=await createClient(); if(!client) throw new Error("The investigation workspace is unavailable.");
  return client;
}
const refresh=()=>{revalidatePath("/internal/intelligence/investigations");revalidatePath("/internal/intelligence/recommendations");};

export async function openInvestigation(formData:FormData){
  const input=z.object({organizationId:uuid,constraintId:uuid,objective:text(10,2000)}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.rpc("open_constraint_investigation",{target_organization_id:input.organizationId,target_constraint_id:input.constraintId,target_objective:input.objective});
  if(error) throw new Error("The investigation could not be opened."); refresh();
}

export async function updateInvestigation(formData:FormData){
  const input=z.object({organizationId:uuid,investigationId:uuid,status:z.enum(["open","gathering_evidence","analyzing","ready_for_recommendation","closed","rejected_no_action"]),analystConclusion:z.string().trim().max(10000).optional(),closureReason:z.string().trim().max(4000).optional()}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const payload:Record<string,unknown>={status:input.status};
  if(input.analystConclusion!==undefined) payload.analyst_conclusion=input.analystConclusion||null;
  if(input.closureReason!==undefined) payload.closure_reason=input.closureReason||null;
  const {data,error}=await client.from("constraint_investigations").update(payload).eq("organization_id",input.organizationId).eq("id",input.investigationId).select("id").maybeSingle();
  if(error||!data) throw new Error("The investigation could not be updated."); refresh();
}

export async function addInvestigationQuestion(formData:FormData){
  const input=z.object({organizationId:uuid,investigationId:uuid,question:text(5,1000),rationale:z.string().trim().max(4000).optional(),evidenceNeeded:z.string().trim().max(4000).optional()}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("investigation_questions").insert({organization_id:input.organizationId,investigation_id:input.investigationId,question:input.question,rationale:input.rationale||null,evidence_needed:input.evidenceNeeded||null});
  if(error) throw new Error("The investigation question could not be added."); refresh();
}

export async function answerInvestigationQuestion(formData:FormData){
  const input=z.object({organizationId:uuid,questionId:uuid,status:z.enum(["answered","not_available","not_relevant"]),answer:z.string().trim().max(10000).optional(),confidence:z.enum(["low","moderate","high"]).optional()}).parse(Object.fromEntries(formData));
  if(input.status==="answered"&&!input.answer) throw new Error("An answer is required.");
  const client=await internalClient(input.organizationId);
  const {data,error}=await client.from("investigation_questions").update({status:input.status,answer:input.answer||null,confidence:input.confidence||null}).eq("organization_id",input.organizationId).eq("id",input.questionId).select("id").maybeSingle();
  if(error||!data) throw new Error("The investigation question could not be updated."); refresh();
}

export async function requestInvestigationEvidence(formData:FormData){
  const input=z.object({organizationId:uuid,investigationId:uuid,title:text(3,180),description:text(5,4000),category:z.enum(["queue_depth","staffing_hours","approval_volume","error_count","exception_rate","manual_handling_time","transaction_volume","capacity_limit","system_latency","handoff_timing","other"])}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("investigation_evidence_requests").insert({organization_id:input.organizationId,investigation_id:input.investigationId,title:input.title,description:input.description,data_category:input.category,client_visible:false});
  if(error) throw new Error("The evidence request could not be added."); refresh();
}

export async function addInvestigationEvidence(formData:FormData){
  const input=z.object({organizationId:uuid,investigationId:uuid,statementType:z.enum(["observed_fact","inference","human_conclusion"]),role:z.enum(["supporting","counterevidence","context"]),statement:text(3,4000),verificationState:z.enum(["observed","verified","disputed"]),observedAt:z.string().optional(),sourceReference:z.string().trim().max(1000).optional()}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("investigation_evidence").insert({organization_id:input.organizationId,investigation_id:input.investigationId,statement_type:input.statementType,evidence_role:input.role,source_type:"analyst_observation",statement:input.statement,verification_state:input.verificationState,observed_at:input.observedAt||null,source_reference:input.sourceReference||null});
  if(error) throw new Error("The evidence record could not be added."); refresh();
}

export async function addCausalMechanism(formData:FormData){
  const input=z.object({organizationId:uuid,investigationId:uuid,title:text(3,180),description:text(10,4000)}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("causal_mechanisms").insert({organization_id:input.organizationId,investigation_id:input.investigationId,title:input.title,description:input.description,status:"candidate",confidence:"low"});
  if(error) throw new Error("The candidate mechanism could not be added."); refresh();
}

export async function updateCausalMechanism(formData:FormData){
  const input=z.object({organizationId:uuid,mechanismId:uuid,status:z.enum(["investigating","supported","rejected"]),confidence:z.enum(["low","moderate","high"]),analystNotes:z.string().trim().max(10000).optional()}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {data,error}=await client.from("causal_mechanisms").update({status:input.status,confidence:input.confidence,analyst_notes:input.analystNotes||null}).eq("organization_id",input.organizationId).eq("id",input.mechanismId).select("id").maybeSingle();
  if(error||!data) throw new Error("The candidate mechanism could not be reviewed."); refresh();
}

export async function linkMechanismEvidence(formData:FormData){
  const input=z.object({organizationId:uuid,mechanismId:uuid,evidenceId:uuid,role:z.enum(["supporting","counterevidence","context"]),rationale:text(3,2000)}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("causal_mechanism_evidence").insert({organization_id:input.organizationId,mechanism_id:input.mechanismId,investigation_evidence_id:input.evidenceId,evidence_role:input.role,rationale:input.rationale});
  if(error) throw new Error("The evidence could not be linked to this mechanism."); refresh();
}

const categories=["process_redesign","policy_change","remove_unnecessary_work","staffing_capacity","training","ownership_change","deterministic_software","workflow_automation","system_integration","internal_software","reporting_visibility","decision_support","ai_assisted","agentic_system","infrastructure_change","no_intervention"] as const;
export async function addInterventionOption(formData:FormData){
  const input=z.object({organizationId:uuid,investigationId:uuid,category:z.enum(categories),title:text(3,180),description:text(10,4000),expectedOutcome:z.string().trim().max(4000).optional(),expectedImpact:z.enum(["unknown","low","medium","high"]),expectedImpactBasis:z.string().trim().max(4000).optional(),simplestReliableRationale:z.string().trim().max(4000).optional()}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("intervention_options").insert({organization_id:input.organizationId,investigation_id:input.investigationId,category:input.category,title:input.title,description:input.description,expected_operational_outcome:input.expectedOutcome||null,expected_impact_label:input.expectedImpact,expected_impact_basis:input.expectedImpactBasis||null,simplest_reliable_rationale:input.simplestReliableRationale||null});
  if(error) throw new Error("The intervention option could not be added."); refresh();
}

export async function reviewInterventionOption(formData:FormData){
  const input=z.object({organizationId:uuid,optionId:uuid,status:z.enum(["under_review","viable","rejected"])}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {data,error}=await client.from("intervention_options").update({status:input.status}).eq("organization_id",input.organizationId).eq("id",input.optionId).select("id").maybeSingle();
  if(error||!data) throw new Error("The intervention option could not be reviewed."); refresh();
}

const dimensions=["operational_impact","addressability","implementation_difficulty","organizational_complexity","risk","time_to_value","cost","maintainability","security","auditability","measurement_quality","reversibility","strategic_leverage"] as const;
export async function saveOptionEvaluation(formData:FormData){
  const input=z.object({organizationId:uuid,optionId:uuid,dimension:z.enum(dimensions),rating:z.enum(["unknown","low","medium","high"]),rationale:text(3,2000)}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("intervention_option_evaluations").upsert({organization_id:input.organizationId,option_id:input.optionId,dimension:input.dimension,rating:input.rating,rationale:input.rationale},{onConflict:"organization_id,option_id,dimension"});
  if(error) throw new Error("The option evaluation could not be saved."); refresh();
}

export async function draftRecommendation(formData:FormData){
  const input=z.object({organizationId:uuid,investigationId:uuid,selectedOptionId:uuid,rationale:text(10,10000),simplestReliableRationale:text(10,4000),expectedOutcome:text(5,4000),risks:z.string().trim().max(4000).optional(),assumptions:z.string().trim().max(4000).optional(),economicContext:z.string().trim().max(4000).optional()}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const payload={organization_id:input.organizationId,investigation_id:input.investigationId,selected_option_id:input.selectedOptionId,status:"draft",rationale:input.rationale,simplest_reliable_rationale:input.simplestReliableRationale,expected_operational_outcome:input.expectedOutcome,risks:input.risks?input.risks.split("\n").map((item)=>item.trim()).filter(Boolean):[],assumptions:input.assumptions?input.assumptions.split("\n").map((item)=>item.trim()).filter(Boolean):[],economic_context:input.economicContext||null};
  const {error}=await client.from("investigation_recommendations").upsert(payload,{onConflict:"organization_id,investigation_id"});
  if(error) throw new Error("The recommendation draft could not be saved."); refresh();
}

export async function addMeasurementPlan(formData:FormData){
  const input=z.object({organizationId:uuid,recommendationId:uuid,metricName:text(2,180),unit:text(1,40),baseline:z.string().optional(),target:z.string().optional(),measurementWindow:text(3,500),dataSource:text(3,1000),verificationMethod:text(3,2000)}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const parseNumber=(value?:string)=>value?.trim()?Number(value):null;
  const baseline=parseNumber(input.baseline),target=parseNumber(input.target);
  if((baseline!==null&&!Number.isFinite(baseline))||(target!==null&&!Number.isFinite(target))) throw new Error("Baseline and target must be valid numbers.");
  const {error}=await client.from("recommendation_measurement_plans").insert({organization_id:input.organizationId,recommendation_id:input.recommendationId,metric_name:input.metricName,unit:input.unit,baseline_value:baseline,target_value:target,measurement_window:input.measurementWindow,data_source:input.dataSource,verification_method:input.verificationMethod});
  if(error) throw new Error("The measurement plan could not be added."); refresh();
}

export async function addRecommendationAlternative(formData:FormData){
  const input=z.object({organizationId:uuid,recommendationId:uuid,optionId:uuid,rationale:text(3,4000)}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("recommendation_alternatives").insert({organization_id:input.organizationId,recommendation_id:input.recommendationId,option_id:input.optionId,rationale:input.rationale});
  if(error) throw new Error("The alternative could not be added."); refresh();
}

export async function addRecommendationEvidence(formData:FormData){
  const input=z.object({organizationId:uuid,recommendationId:uuid,evidenceId:uuid,role:z.enum(["supporting","counterevidence","risk","assumption"]),rationale:text(3,2000)}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {error}=await client.from("recommendation_evidence").insert({organization_id:input.organizationId,recommendation_id:input.recommendationId,investigation_evidence_id:input.evidenceId,role:input.role,rationale:input.rationale});
  if(error) throw new Error("The recommendation evidence could not be linked."); refresh();
}

export async function reviewRecommendation(formData:FormData){
  const input=z.object({organizationId:uuid,recommendationId:uuid,status:z.enum(["under_review","recommended","rejected","deferred","approved_for_architecture"])}).parse(Object.fromEntries(formData));
  const client=await internalClient(input.organizationId);
  const {data,error}=await client.from("investigation_recommendations").update({status:input.status}).eq("organization_id",input.organizationId).eq("id",input.recommendationId).select("id").maybeSingle();
  if(error||!data) throw new Error("The recommendation could not be reviewed. Confirm that the option is viable and a measurement plan is complete."); refresh();
}
