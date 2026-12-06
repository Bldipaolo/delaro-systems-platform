"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { requireInternalUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";

const optionalUuid=z.union([z.literal(""),z.string().uuid()]).transform((value)=>value||null);
async function workspace(organizationId:string){
  const context=await requireInternalUserContext(); if(!context) throw new Error("An authenticated internal workspace is required.");
  const membership=context.memberships.find((item)=>item.organizationId===organizationId&&canViewInternalWorkspace(item.role));
  if(!membership) throw new Error("Internal organization access required.");
  const client=await createClient(); if(!client) throw new Error("Incident management is unavailable.");
  return {client,context,membership};
}
function refresh(incidentId?:string){
  revalidatePath("/internal/incidents"); revalidatePath("/incidents"); revalidatePath("/overview"); revalidatePath("/activity");
  if(incidentId){revalidatePath(`/internal/incidents/${incidentId}`);revalidatePath(`/incidents/${incidentId}`);}
}

export async function createIncident(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),title:z.string().trim().min(2).max(180),clientSummary:z.string().trim().min(2).max(1200),
    internalDescription:z.string().trim().max(10000).optional().default(""),severity:z.enum(["low","medium","high","critical"]),
    category:z.enum(["workflow_failure","source_outage","authentication","integration_failure","data_freshness","performance_degradation","processing_backlog","external_provider_outage","business_process_disruption","other"]),
    ownerMembershipId:optionalUuid,workflowId:optionalUuid,sourceId:optionalUuid,processId:optionalUuid,
  }).parse(Object.fromEntries(formData));
  const {client}=await workspace(input.organizationId);
  const {data,error}=await client.from("incidents").insert({organization_id:input.organizationId,title:input.title,client_summary:input.clientSummary,
    severity:input.severity,category:input.category,source_type:"manual",owner_membership_id:input.ownerMembershipId,
    workflow_id:input.workflowId,measurement_source_id:input.sourceId,process_id:input.processId}).select("id").single();
  if(error||!data) throw new Error(error?.message??"The incident could not be created.");
  if(input.internalDescription){
    const {error:detailError}=await client.from("incident_internal_details").insert({organization_id:input.organizationId,incident_id:data.id,internal_description:input.internalDescription});
    if(detailError) throw new Error("The incident opened, but its internal description could not be saved.");
  }
  refresh(data.id);
}

export async function openIncidentFromSignal(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),signalId:z.string().uuid(),title:z.string().trim().min(2).max(180),clientSummary:z.string().trim().min(2).max(1200),
    severity:z.enum(["low","medium","high","critical"]),category:z.enum(["workflow_failure","source_outage","authentication","integration_failure","data_freshness","performance_degradation","processing_backlog","external_provider_outage","business_process_disruption","other"]),ownerMembershipId:z.string().uuid(),
  }).parse(Object.fromEntries(formData));
  const {client}=await workspace(input.organizationId);
  const {data,error}=await client.rpc("open_incident_from_signal",{target_organization_id:input.organizationId,target_signal_id:input.signalId,
    target_category:input.category,target_severity:input.severity,target_title:input.title,target_client_summary:input.clientSummary,target_owner_membership_id:input.ownerMembershipId});
  if(error||!data) throw new Error(error?.message??"The signal could not be opened as an incident.");
  refresh(String(data));
}

export async function updateIncidentState(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),incidentId:z.string().uuid(),status:z.enum(["acknowledged","investigating","mitigating","monitoring","resolved","closed","dismissed","open"])}).parse(Object.fromEntries(formData));
  const {client}=await workspace(input.organizationId); const {data,error}=await client.from("incidents").update({status:input.status}).eq("organization_id",input.organizationId).eq("id",input.incidentId).select("id").maybeSingle();
  if(error||!data) throw new Error(error?.message??"The incident state could not be changed."); refresh(input.incidentId);
}

export async function assignIncidentOwner(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),incidentId:z.string().uuid(),ownerMembershipId:z.string().uuid()}).parse(Object.fromEntries(formData));
  const {client}=await workspace(input.organizationId); const {data,error}=await client.from("incidents").update({owner_membership_id:input.ownerMembershipId}).eq("organization_id",input.organizationId).eq("id",input.incidentId).select("id").maybeSingle();
  if(error||!data) throw new Error(error?.message??"The incident owner could not be assigned."); refresh(input.incidentId);
}

export async function updateIncidentVisibility(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),incidentId:z.string().uuid(),visibility:z.enum(["internal_only","client_visible"])}).parse(Object.fromEntries(formData));
  const {client}=await workspace(input.organizationId); const {data,error}=await client.from("incidents").update({client_visibility:input.visibility}).eq("organization_id",input.organizationId).eq("id",input.incidentId).select("id").maybeSingle();
  if(error||!data) throw new Error(error?.message??"Client visibility could not be changed."); refresh(input.incidentId);
}

export async function addIncidentNote(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),incidentId:z.string().uuid(),noteType:z.enum(["investigation","mitigation","client_communication","root_cause","follow_up"]),note:z.string().trim().min(2).max(10000)}).parse(Object.fromEntries(formData));
  const {client,membership}=await workspace(input.organizationId); const {error}=await client.from("incident_notes").insert({organization_id:input.organizationId,incident_id:input.incidentId,note_type:input.noteType,note:input.note,actor_membership_id:membership.id});
  if(error) throw new Error(error.message); refresh(input.incidentId);
}

export async function addIncidentMitigation(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),incidentId:z.string().uuid(),action:z.string().trim().min(2).max(5000),reason:z.string().trim().max(3000).optional().default(""),result:z.string().trim().max(3000).optional().default(""),evidenceReference:z.string().trim().max(1000).optional().default("")}).parse(Object.fromEntries(formData));
  const {client,membership}=await workspace(input.organizationId); const {error}=await client.from("incident_mitigations").insert({organization_id:input.organizationId,incident_id:input.incidentId,action_taken:input.action,reason:input.reason||null,observed_result:input.result||null,evidence_reference:input.evidenceReference||null,actor_membership_id:membership.id});
  if(error) throw new Error(error.message); refresh(input.incidentId);
}

export async function publishIncidentUpdate(formData:FormData){
  const input=z.object({organizationId:z.string().uuid(),incidentId:z.string().uuid(),updateType:z.enum(["investigating","monitoring","resolved","general"]),title:z.string().trim().min(2).max(180),summary:z.string().trim().min(2).max(2000)}).parse(Object.fromEntries(formData));
  const {client,membership}=await workspace(input.organizationId); const {data,error}=await client.from("incident_client_updates").insert({organization_id:input.organizationId,incident_id:input.incidentId,update_type:input.updateType,title:input.title,summary:input.summary,created_by_membership_id:membership.id}).select("id").single();
  if(error||!data) throw new Error(error?.message??"The client update could not be drafted.");
  const {error:publishError}=await client.from("incident_client_updates").update({publication_status:"published"}).eq("organization_id",input.organizationId).eq("id",data.id);
  if(publishError) throw new Error(publishError.message); refresh(input.incidentId);
}
