import type {ValueEditorData} from "@/lib/operating/workflow-value";
import {getInternalEconomicImpact} from "@/lib/data/economic-impact";
import { requireInternalUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";

export async function internalWorkflowStory(id:string,requested?:string) {
  const ctx=await requireInternalUserContext();
  const db=await createClient();
  if (!ctx || !db) return null;
  const org=requested ?? ctx.organization.id;
  if (!ctx.memberships.some(m=>m.organizationId===org && canViewInternalWorkspace(m.role))) return null;
  const w=await db.from("implementation_workflows").select("id,workflow_name,purpose,implementation_id,process_id,monitoring_status,last_successful_execution_at,last_failure_at").eq("organization_id",org).eq("id",id).maybeSingle().throwOnError();
  if (!w.data) return null;
  const workflow=w.data;
  const [specs,links,issues,signals,implementation,investigations,counts,economic,editor]=await Promise.all([
    db.from("measurement_specifications").select("id,metric_id,definition_version,minimum_baseline_sample_count,measurement_source_id").eq("organization_id",org).eq("workflow_id",id).eq("status","active").eq("provenance_policy","strict_production").order("spec_key").throwOnError(),
    db.from("workflow_metrics").select("metric_id").eq("organization_id",org).eq("workflow_id",id).order("created_at").limit(2).throwOnError(),
    db.from("incidents").select("id,title,status").eq("organization_id",org).eq("workflow_id",id).not("status","in","(resolved,closed,dismissed)").limit(5).throwOnError(),
    db.from("operational_signals").select("title,signal_type").eq("organization_id",org).eq("workflow_id",id).in("status",["active","acknowledged","monitoring"]).neq("signal_type","metric_improvement").limit(5).throwOnError(),
    workflow.implementation_id ? db.from("implementations").select("name,status,desired_outcome,actual_deployment_date,initiative_id").eq("organization_id",org).eq("id",workflow.implementation_id).maybeSingle().throwOnError() : null,
    workflow.process_id ? db.from("constraint_investigations").select("objective,status,investigation_questions(question,status),investigation_recommendations(expected_operational_outcome,status)").eq("organization_id",org).eq("process_id",workflow.process_id).not("status","in","(closed,rejected_no_action)").limit(4).throwOnError() : null,
    Promise.all(["successful","failed"].map(status=>db.from("workflow_executions").select("id",{count:"exact",head:true}).eq("organization_id",org).eq("workflow_id",id).eq("status",status).throwOnError())),
    getInternalEconomicImpact(org),
    db.rpc("workflow_value_summary",{org,editing:id}).throwOnError(),
  ]);
  const spec=links.data?.length===1 ? specs.data?.find(s=>s.metric_id===links.data![0].metric_id) : specs.data?.length===1 ? specs.data[0] : undefined;
  const base={org,client:ctx.organizations.find(o=>o.id===org)!.name,editor:editor.data as ValueEditorData,workflow,models:economic.models.filter(m=>m.valid && m.workflowIds?.includes(id)),implementation:implementation?.data,investigations:investigations?.data ?? [],issues:issues.data ?? [],signals:signals.data ?? [],success:counts[0].count,failed:counts[1].count};
  if (!spec) return {...base,measure:null};
  const [metric,samples,summary,baseline]=await Promise.all([
    db.from("measurement_metrics").select("name,unit,improvement_direction").eq("organization_id",org).eq("id",spec.metric_id).single().throwOnError(),
    db.from("metric_observations").select("id,measured_at,measured_value,workflow_version,metric_observation_exclusions!metric_observation_exclusions_observation_id_fkey(id)").eq("organization_id",org).eq("measurement_specification_id",spec.id).eq("measurement_definition_version",spec.definition_version).eq("observation_classification","representative").eq("provenance_validated",true).in("measurement_status",["observed","verified"]).neq("verification_status","rejected").is("metric_observation_exclusions",null).order("measured_at",{ascending:false}).limit(100).throwOnError(),
    db.from("command_measurements").select("n,median_value,source_status,candidate_id").eq("organization_id",org).eq("id",spec.id).single().throwOnError(),
    db.from("metric_baselines").select("value,period_end,verified_at,sample_size,statistic_used,workflow_versions").eq("organization_id",org).eq("measurement_specification_id",spec.id).eq("measurement_definition_version",spec.definition_version).eq("verification_status","verified").order("verified_at",{ascending:false}).limit(1).maybeSingle().throwOnError(),
  ]);
  return {...base,measure:{...metric.data!,...summary.data!,floor:spec.minimum_baseline_sample_count,samples:samples.data ?? [],baseline:baseline.data}};
}
