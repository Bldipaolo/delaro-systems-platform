import {workflowScope} from "@/lib/operating/workflow-scope";
import type { PublishedEstimate } from "@/lib/operating/workflow-value";
import {getClientIncidents} from "@/lib/data/incidents";
import {cache} from "react";
import {requireCurrentUserContext,requireInternalUserContext} from "@/lib/auth/context";
import {canViewInternalWorkspace} from "@/lib/auth/permissions";
import {createClient} from "@/lib/supabase/server";
import type {WorkspaceAnalytics} from "@/lib/operating/analytics";
import {getClientWorkflows,publishedMeasures} from "@/lib/data/workflow-observability";
import {getConsultantCommand} from "@/lib/data/consultant-command";

const read=cache(async(org:string,internal:boolean)=>{
  const db=await createClient();
  if(!db) throw new Error("Workspace unavailable.");
  const [{data,error},drafts]=await Promise.all([
    db.rpc("live_workspace_analytics",{org,internal_view:internal}),
    internal ? db.from("workflow_value_rules").select("workflow_id").eq("organization_id",org)
      .eq("stage","draft").throwOnError() : null,
  ]);
  const draftIds=new Set(drafts?.data.map(r=>r.workflow_id));
  if(error || !data) throw new Error("Unable to load workflow analytics.",{cause:error});
  const { rates, ...analytics } = data as WorkspaceAnalytics & {rates: PublishedEstimate[]};
  const estimates = new Map(rates.map(rule => [rule.workflow, rule]));
  if(!analytics.flows.length) return analytics;
  const ids=analytics.flows.map(f=>f.id);
  const links=internal ? (await db.from("workflow_metrics").select("workflow_id,measurement_metrics!inner(name)")
    .eq("organization_id",org).in("workflow_id",ids).order("created_at").throwOnError()).data.map(row=>({
      workflowId:row.workflow_id,name:(Array.isArray(row.measurement_metrics)?row.measurement_metrics[0]:row.measurement_metrics).name
    })) : await publishedMeasures(db,org,ids);
  const names=new Map<string,string[]>();
  for(const {workflowId,name} of links) names.set(workflowId,[...(names.get(workflowId)??[]),name]);
  return {...analytics,flows:analytics.flows.map(f=>({...f,...(internal ? {hasValueDraft:draftIds.has(f.id)} : {}),estimate:estimates.get(f.id),measure:names.get(f.id)?.join(" · ")??null}))};
});
export const clientAnalytics=cache(async():Promise<WorkspaceAnalytics>=>{
  const ctx=await requireCurrentUserContext();
  if(ctx) return read(ctx.organization.id,false);
  const [demo,incidents]=await Promise.all([getClientWorkflows(),getClientIncidents()]);
  const active=incidents.filter(i=>i.status!=="resolved");
  return {month:new Date().toISOString().slice(0,7)+"-01",issues:active.length,time:[],amounts:[],flows:demo.map(w=>({
    id:w.id,name:w.name,purpose:w.purpose,state:w.monitoringStatus,reported:w.lastReportedAt,issues:active.filter(i=>i.workflowId===w.id).length,
    days:w.executions.map(e=>({day:e.lastEventAt.slice(0,10),runs:1,ok:Number(e.status==="successful"),failed:Number(e.status==="failed")}))
  }))} satisfies WorkspaceAnalytics;
});
export const portfolioAnalytics=cache(async()=>{
  const context=await requireInternalUserContext();
  if(!context) return [];
  const command=await getConsultantCommand();
  const allowed=new Set(context.memberships.filter(m=>canViewInternalWorkspace(m.role)).map(m=>m.organizationId));
  const clients=command.clients.filter(c=>allowed.has(c.id));
  const result=[];
  for(let i=0;i<clients.length;i+=6) result.push(...await Promise.all(clients.slice(i,i+6).map(async c=>({...c,analytics:await read(c.id,true),active:c.id===command.activeId}))));
  return result;
});

export async function internalWorkflowAnalytics(org:string, workflow:string) {
  const ctx=await requireInternalUserContext();
  if(!ctx?.memberships.some(m=>m.organizationId===org && canViewInternalWorkspace(m.role)))
    throw new Error("Internal workflow unavailable.");
  return workflowScope(await read(org,true),[workflow]);
}
