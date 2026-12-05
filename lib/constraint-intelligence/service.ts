import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { synthesizeConstraintCandidates } from "./synthesis";
import type { SynthesisCounterevidence, SynthesisSignal } from "./types";

const digest=(value:string)=>createHash("sha256").update(value,"utf8").digest("hex");
const confidenceStrength=(value:unknown)=>value==="high"?.9:value==="medium"?.6:.3;

export async function synthesizeOrganizationConstraints(organizationId:string){
  const client=createAdminClient();
  const {data:signalRows,error:signalError}=await client.from("operational_signals")
    .select("id,title,signal_type,status,severity,confidence,consecutive_periods,process_id,operational_area_id,metric_id,workflow_id,current_window_start,current_window_end,evidence_summary,economic_context")
    .eq("organization_id",organizationId).in("status",["active","acknowledged"]).order("last_observed_at",{ascending:false}).limit(500);
  if(signalError) throw new Error(`Constraint synthesis signals unavailable: ${signalError.code??"unknown"}`);
  const processIds=[...new Set((signalRows??[]).flatMap((row)=>row.process_id?[row.process_id]:[]))];
  if(!processIds.length) return {candidates:0,reason:"no_mapped_active_signals"};
  const [{data:processes},{data:metrics},{data:workflows},{data:rules},{data:evaluations}]=await Promise.all([
    client.from("processes").select("id,name,operational_area_id").eq("organization_id",organizationId).in("id",processIds),
    client.from("measurement_metrics").select("id,name,process_id,process_step_id,source_system_id").eq("organization_id",organizationId).in("process_id",processIds).limit(500),
    client.from("implementation_workflows").select("id,workflow_name,process_id").eq("organization_id",organizationId).in("process_id",processIds).limit(500),
    client.from("operational_signal_rules").select("id,entity_type,metric_id,workflow_id,measurement_source_id,name").eq("organization_id",organizationId).eq("status","active").limit(1000),
    client.from("operational_signal_evaluations").select("id,rule_id,outcome,reason_code,details,evaluated_at").eq("organization_id",organizationId).order("evaluated_at",{ascending:false}).limit(1000),
  ]);
  const processMap=new Map((processes??[]).map((row)=>[row.id,row]));
  const metricMap=new Map((metrics??[]).map((row)=>[row.id,row]));
  const workflowMap=new Map((workflows??[]).map((row)=>[row.id,row]));
  const stepIds=[...new Set((metrics??[]).flatMap((row)=>row.process_step_id?[row.process_step_id]:[]))];
  const systemIds=[...new Set((metrics??[]).flatMap((row)=>row.source_system_id?[row.source_system_id]:[]))];
  const [{data:steps},{data:systems},{data:sources},{data:processSystems}]=await Promise.all([
    stepIds.length?client.from("process_steps").select("id,name").eq("organization_id",organizationId).in("id",stepIds):Promise.resolve({data:[]}),
    systemIds.length?client.from("systems").select("id,name").eq("organization_id",organizationId).in("id",systemIds):Promise.resolve({data:[]}),
    client.from("measurement_sources").select("id,name,system_id,status").eq("organization_id",organizationId).limit(500),
    client.from("process_systems").select("process_id,system_id").eq("organization_id",organizationId).in("process_id",processIds).limit(1000),
  ]);
  const stepMap=new Map((steps??[]).map((row)=>[row.id,row.name]));
  const systemMap=new Map((systems??[]).map((row)=>[row.id,row.name]));
  const sourceMap=new Map((sources??[]).map((row)=>[row.id,row]));
  const systemProcesses=new Map<string,string[]>();
  for(const row of processSystems??[]) systemProcesses.set(row.system_id,[...(systemProcesses.get(row.system_id)??[]),row.process_id]);
  const signals:SynthesisSignal[]=(signalRows??[]).flatMap((row)=>{
    const process=processMap.get(row.process_id); if(!process||!row.current_window_end) return [];
    const metric=row.metric_id?metricMap.get(row.metric_id):null;
    const sourceHealth=(row.evidence_summary as Record<string,unknown>|null)?.sourceHealth;
    return [{id:row.id,organizationId,title:row.title,signalType:row.signal_type,dimensionName:metric?.name??row.title,status:row.status as SynthesisSignal["status"],severity:row.severity,
      confidence:row.confidence,consecutivePeriods:row.consecutive_periods,sourceTrusted:sourceHealth==null||sourceHealth==="healthy",
      metricId:row.metric_id,workflowId:row.workflow_id,processId:process.id,processName:process.name,operationalAreaId:row.operational_area_id??process.operational_area_id,
      stepId:metric?.process_step_id??null,stepName:metric?.process_step_id?stepMap.get(metric.process_step_id)??null:null,
      systemId:metric?.source_system_id??null,systemName:metric?.source_system_id?systemMap.get(metric.source_system_id)??null:null,
      currentWindowStart:row.current_window_start,currentWindowEnd:row.current_window_end,
      economicContextPresent:Boolean((row.economic_context as {models?:unknown[]}|null)?.models?.length)}];
  });
  const latestEvaluation=new Map<string,(typeof evaluations extends Array<infer T>|null?T:never)>();
  for(const evaluation of evaluations??[]) if(!latestEvaluation.has(evaluation.rule_id)) latestEvaluation.set(evaluation.rule_id,evaluation as never);
  const counterevidence:SynthesisCounterevidence[]=[];
  for(const rule of rules??[]){
    const evaluation=latestEvaluation.get(rule.id) as {id:string;outcome:string;reason_code:string;details:Record<string,unknown>}|undefined;
    if(!evaluation||evaluation.outcome!=="normal") continue;
    let processId:string|null=null; let entityId:string|null=null; let entityName=rule.name;
    if(rule.metric_id){const metric=metricMap.get(rule.metric_id);processId=metric?.process_id??null;entityId=rule.metric_id;entityName=metric?.name??rule.name;}
    else if(rule.workflow_id){const workflow=workflowMap.get(rule.workflow_id);processId=workflow?.process_id??null;entityId=rule.workflow_id;entityName=workflow?.workflow_name??rule.name;}
    else if(rule.measurement_source_id){const source=sourceMap.get(rule.measurement_source_id);const mapped=source?.system_id?systemProcesses.get(source.system_id)??[]:[];processId=mapped.length===1?mapped[0]:null;entityId=rule.measurement_source_id;entityName=source?.name??rule.name;}
    if(!processId||!entityId) continue;
    counterevidence.push({evaluationId:evaluation.id,processId,entityType:rule.entity_type,entityId,entityName,
      strength:confidenceStrength(evaluation.details?.confidence),rationale:`${entityName} remained within its expected range in the latest compatible evaluation.`});
  }
  const candidates=synthesizeConstraintCandidates({signals,counterevidence});
  for(const candidate of candidates){
    const values={title:candidate.title,summary:candidate.summary,hypothesis_type:candidate.hypothesisType,
      confidence:candidate.score.confidence,confidence_score:candidate.score.total,
      score_components:{...candidate.score.components,rationale:candidate.score.rationale},operational_area_id:candidate.operationalAreaId,
      process_id:candidate.processId,step_id:candidate.stepId,system_id:candidate.systemId,current_window_start:candidate.windowStart,
      current_window_end:candidate.windowEnd,supporting_signal_count:candidate.supportingSignals.length,counterevidence_count:candidate.counterevidence.length,
      unknowns:candidate.unknowns,investigation_suggestions:candidate.investigationSuggestions,
      pattern_key:candidate.clusterKey,identity_version:2,pattern_dimensions:candidate.patternDimensions,last_evaluated_at:new Date().toISOString()};
    const {data:current}=await client.from("constraint_hypotheses").select("id,status").eq("organization_id",organizationId)
      .or(`pattern_key.eq.${candidate.clusterKey},cluster_key.eq.${candidate.clusterKey}`).limit(1).maybeSingle();
    let existing=current;
    if(!existing){
      let legacyQuery=client.from("constraint_hypotheses").select("id,status").eq("organization_id",organizationId)
        .eq("process_id",candidate.processId).is("pattern_key",null);
      legacyQuery=candidate.stepId?legacyQuery.eq("step_id",candidate.stepId):legacyQuery.is("step_id",null);
      legacyQuery=candidate.systemId?legacyQuery.eq("system_id",candidate.systemId):legacyQuery.is("system_id",null);
      const legacy=await legacyQuery.order("last_evaluated_at",{ascending:false}).limit(1).maybeSingle();
      existing=legacy.data;
    }
    const result=existing
      ? await client.from("constraint_hypotheses").update(values).eq("organization_id",organizationId).eq("id",existing.id).select("id").single()
      : await client.from("constraint_hypotheses").insert({organization_id:organizationId,cluster_key:candidate.clusterKey,status:"candidate",...values}).select("id").single();
    if(result.error||!result.data) throw new Error(`Constraint hypothesis persistence failed: ${result.error?.code??"unknown"}`);
    for(const signal of candidate.supportingSignals){
      const {error}=await client.from("constraint_hypothesis_signal_links").upsert({organization_id:organizationId,hypothesis_id:result.data.id,
        signal_id:signal.id,evidence_role:"supporting",rationale:`${signal.title} overlaps the candidate's process and evidence window.`,
        relevance_score:Math.min(100,50+signal.consecutivePeriods*5)},{onConflict:"organization_id,hypothesis_id,signal_id,evidence_role"});
      if(error) throw new Error(`Constraint signal linkage failed: ${error.code??"unknown"}`);
    }
    for(const evidence of candidate.counterevidence){
      const evidenceKey=digest(`${organizationId}:${result.data.id}:${evidence.evaluationId}:counterevidence`);
      const {error}=await client.from("constraint_hypothesis_evidence").upsert({organization_id:organizationId,hypothesis_id:result.data.id,
        evidence_key:evidenceKey,evidence_kind:"counterevidence",source_type:evidence.entityType,signal_evaluation_id:evidence.evaluationId,
        metric_id:evidence.entityType==="metric"?evidence.entityId:null,workflow_id:evidence.entityType==="workflow"?evidence.entityId:null,
        note:evidence.rationale,verification_state:"observed"},{onConflict:"organization_id,hypothesis_id,evidence_key",ignoreDuplicates:true});
      if(error) throw new Error(`Constraint counterevidence persistence failed: ${error.code??"unknown"}`);
    }
  }
  return {candidates:candidates.length,reason:candidates.length?"synthesized":"insufficient_related_evidence"};
}
