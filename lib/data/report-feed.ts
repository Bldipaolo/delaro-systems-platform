import {requireCurrentUserContext} from "@/lib/auth/context";
import {createClient} from "@/lib/supabase/server";
import {getClientWorkflows} from "./workflow-observability";
import type {Flow} from "@/lib/operating/analytics";
import {executionStatuses, type ExecutionStatus} from "@/lib/workflow-observability/types";

export type ReportFilters = {workflow?:string; status?:string; day?:string; period?:string};
export type Report = {id:string; workflowId:string; name:string; date:string; status:ExecutionStatus; duration:number|null};

export async function reportFeed(flows:Flow[], filters:ReportFilters = {}, limit=30):Promise<Report[]> {
  const names=new Map(flows.filter(f=>!filters.workflow || f.id===filters.workflow).map(f=>[f.id,f.name]));
  if (!names.size) return [];
  const status=executionStatuses.find(s=>s===filters.status);
  const day=filters.day && /^\d{4}-\d{2}-\d{2}$/.test(filters.day) ? Date.parse(filters.day) : NaN;
  const end=Number.isFinite(day) ? day+86400000 : Date.now()+1;
  const start=Number.isFinite(day) ? day : end-(filters.period==="7"?7:filters.period==="1"?1:30)*86400000;
  const ctx=await requireCurrentUserContext();
  if (!ctx) {
    const demo=await getClientWorkflows();
    return demo.flatMap(f=>f.executions.map(e=>({id:e.id,workflowId:f.id,name:f.name,date:e.lastEventAt,status:e.status,duration:e.durationMs})))
      .filter(e=>names.has(e.workflowId) && (!status || status===e.status) && Date.parse(e.date)>=start && Date.parse(e.date)<end)
      .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit);
  }
  const db=await createClient();
  if (!db) throw new Error("Execution feed unavailable.");
  let query=db.from("workflow_executions").select("id,workflow_id,last_event_at,status,duration_ms")
    .eq("organization_id",ctx.organization.id).in("workflow_id",[...names.keys()])
    .gte("last_event_at",new Date(start).toISOString()).lt("last_event_at",new Date(end).toISOString());
  if (status) query=query.eq("status",status);
  const {data}=await query.order("last_event_at",{ascending:false}).order("id").limit(limit).throwOnError();
  return data.map(e=>({id:e.id, workflowId:e.workflow_id,name:names.get(e.workflow_id)!,date:e.last_event_at,status:e.status,duration:e.duration_ms}));
}
