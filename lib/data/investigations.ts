import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { requireInternalUserContext } from "@/lib/auth/context";
import { demoInvestigations } from "@/lib/investigations/demo";
import { causalConfidence, evidenceCompleteness } from "@/lib/investigations/methodology";
import type { CausalMechanismView, InvestigationEvidenceView, InvestigationView, InvestigationWorkspace, InterventionOptionView, RecommendationView } from "@/lib/investigations/types";
import { createClient } from "@/lib/supabase/server";

const numeric=(value:unknown)=>value===null||value===undefined?null:Number(value);
const rowsFor=<T extends {investigation_id:string}>(rows:T[],id:string)=>rows.filter((row)=>row.investigation_id===id);

export async function getInvestigationWorkspace(input:{organizationId?:string;status?:string}={}):Promise<InvestigationWorkspace>{
  const context=await requireInternalUserContext();
  if(!context) return {organizations:[{id:"demo-northstar",name:"Northstar Manufacturing"}],selectedOrganizationId:"demo-northstar",investigations:demoInvestigations,eligibleConstraints:[],editable:false};
  const allowedMemberships=context.memberships.filter((membership)=>canViewInternalWorkspace(membership.role));
  const allowedIds=new Set(allowedMemberships.map((membership)=>membership.organizationId));
  const selectedOrganizationId=input.organizationId&&allowedIds.has(input.organizationId)?input.organizationId:context.organization.id;
  if(!allowedIds.has(selectedOrganizationId)) throw new Error("Internal organization access required.");
  const organizations=context.organizations.filter((organization)=>allowedIds.has(organization.id)).map(({id,name})=>({id,name}));
  const organizationName=organizations.find((item)=>item.id===selectedOrganizationId)?.name??"Client organization";
  const client=await createClient();
  if(!client) throw new Error("Investigation workspace unavailable.");

  let investigationQuery=client.from("constraint_investigations").select("id,organization_id,constraint_id,status,owner_membership_id,objective,known_facts,unknowns,analyst_conclusion,closure_reason,process_id,step_id,system_id,updated_at")
    .eq("organization_id",selectedOrganizationId).order("updated_at",{ascending:false}).limit(100);
  if(input.status) investigationQuery=investigationQuery.eq("status",input.status);
  const [{data:investigations,error:investigationError},{data:constraints,error:constraintError}]=await Promise.all([
    investigationQuery,
    client.from("process_constraints").select("id,issue_description,process_id,confirmed_at,source_hypothesis_id").eq("organization_id",selectedOrganizationId).not("confirmed_at","is",null).order("created_at",{ascending:false}).limit(250),
  ]);
  if(investigationError||constraintError) throw new Error("Unable to load investigations.");
  const investigationRows=(investigations??[]) as Array<Record<string,any>>;
  const investigationIds=investigationRows.map((row)=>row.id as string);
  const constraintRows=(constraints??[]) as Array<Record<string,any>>;
  const constraintIds=[...new Set(investigationRows.map((row)=>row.constraint_id as string))];
  const processIds=[...new Set([...investigationRows.map((row)=>row.process_id as string),...constraintRows.map((row)=>row.process_id as string)].filter(Boolean))];
  const stepIds=[...new Set(investigationRows.map((row)=>row.step_id as string).filter(Boolean))];
  const systemIds=[...new Set(investigationRows.map((row)=>row.system_id as string).filter(Boolean))];
  const ownerIds=[...new Set(investigationRows.map((row)=>row.owner_membership_id as string).filter(Boolean))];

  const empty={data:[],error:null};
  const [processesResult,stepsResult,systemsResult,membersResult,questionsResult,requestsResult,evidenceResult,mechanismsResult,mechanismLinksResult,optionsResult,evaluationsResult,costsResult,recommendationsResult,alternativesResult,recommendationEvidenceResult,plansResult,eventsResult]=await Promise.all([
    processIds.length?client.from("processes").select("id,name").eq("organization_id",selectedOrganizationId).in("id",processIds):Promise.resolve(empty),
    stepIds.length?client.from("process_steps").select("id,name").eq("organization_id",selectedOrganizationId).in("id",stepIds):Promise.resolve(empty),
    systemIds.length?client.from("systems").select("id,name").eq("organization_id",selectedOrganizationId).in("id",systemIds):Promise.resolve(empty),
    ownerIds.length?client.from("organization_memberships").select("id,user_id").eq("organization_id",selectedOrganizationId).in("id",ownerIds):Promise.resolve(empty),
    investigationIds.length?client.from("investigation_questions").select("id,investigation_id,question,rationale,evidence_needed,status,answer,confidence").eq("organization_id",selectedOrganizationId).in("investigation_id",investigationIds).order("created_at"):Promise.resolve(empty),
    investigationIds.length?client.from("investigation_evidence_requests").select("id,investigation_id,title,description,data_category,status,client_visible").eq("organization_id",selectedOrganizationId).in("investigation_id",investigationIds).order("created_at"):Promise.resolve(empty),
    investigationIds.length?client.from("investigation_evidence").select("id,investigation_id,statement_type,evidence_role,source_type,statement,verification_state,observed_at,created_at").eq("organization_id",selectedOrganizationId).in("investigation_id",investigationIds).order("observed_at",{ascending:true}):Promise.resolve(empty),
    investigationIds.length?client.from("causal_mechanisms").select("id,investigation_id,title,description,status,confidence,analyst_notes").eq("organization_id",selectedOrganizationId).in("investigation_id",investigationIds).order("created_at"):Promise.resolve(empty),
    client.from("causal_mechanism_evidence").select("mechanism_id,investigation_evidence_id,evidence_role,rationale").eq("organization_id",selectedOrganizationId).limit(1000),
    investigationIds.length?client.from("intervention_options").select("id,investigation_id,category,title,description,status,expected_operational_outcome,expected_impact_label,expected_impact_basis,simplest_reliable_rationale,implementation_cost_amount,implementation_cost_currency,cost_evidence_state").eq("organization_id",selectedOrganizationId).in("investigation_id",investigationIds).order("created_at"):Promise.resolve(empty),
    client.from("intervention_option_evaluations").select("option_id,dimension,rating,rationale").eq("organization_id",selectedOrganizationId).limit(2000),
    client.from("intervention_cost_assumptions").select("option_id,category,amount,currency,cost_type,recurrence,basis").eq("organization_id",selectedOrganizationId).limit(1000),
    investigationIds.length?client.from("investigation_recommendations").select("id,investigation_id,selected_option_id,status,rationale,simplest_reliable_rationale,expected_operational_outcome,risks,assumptions,economic_context,reviewed_at").eq("organization_id",selectedOrganizationId).in("investigation_id",investigationIds):Promise.resolve(empty),
    client.from("recommendation_alternatives").select("recommendation_id,option_id,rationale").eq("organization_id",selectedOrganizationId).limit(1000),
    client.from("recommendation_evidence").select("recommendation_id,investigation_evidence_id,role,rationale").eq("organization_id",selectedOrganizationId).limit(1000),
    client.from("recommendation_measurement_plans").select("id,recommendation_id,metric_name,unit,baseline_value,target_value,measurement_window,data_source,verification_method").eq("organization_id",selectedOrganizationId).limit(1000),
    investigationIds.length?client.from("investigation_events").select("id,investigation_id,event_type,summary,created_at").eq("organization_id",selectedOrganizationId).in("investigation_id",investigationIds).order("created_at",{ascending:false}).limit(1000):Promise.resolve(empty),
  ]);
  const results=[processesResult,stepsResult,systemsResult,membersResult,questionsResult,requestsResult,evidenceResult,mechanismsResult,mechanismLinksResult,optionsResult,evaluationsResult,costsResult,recommendationsResult,alternativesResult,recommendationEvidenceResult,plansResult,eventsResult];
  if(results.some((result)=>result.error)) throw new Error("Unable to load investigation evidence and recommendations.");
  const named=(rows:unknown)=>new Map(((rows??[]) as Array<{id:string;name:string}>).map((row)=>[row.id,row.name]));
  const processNames=named(processesResult.data); const stepNames=named(stepsResult.data); const systemNames=named(systemsResult.data);
  const membershipRows=(membersResult.data??[]) as Array<{id:string;user_id:string}>;
  const userIds=[...new Set(membershipRows.map((row)=>row.user_id))];
  const profiles=userIds.length?await client.from("profiles").select("id,full_name,email").in("id",userIds):empty;
  if(profiles.error) throw new Error("Unable to load investigation owners.");
  const profileNames=new Map(((profiles.data??[]) as Array<{id:string;full_name:string|null;email:string}>).map((row)=>[row.id,row.full_name??row.email]));
  const ownerNames=new Map(membershipRows.map((row)=>[row.id,profileNames.get(row.user_id)??"Delaro reviewer"]));
  const constraintNames=new Map(constraintRows.map((row)=>[row.id as string,row.issue_description as string]));
  const optionRows=(optionsResult.data??[]) as Array<{investigation_id:string;[key:string]:any}>;
  const optionNames=new Map(optionRows.map((row)=>[row.id as string,row.title as string]));

  const views:InvestigationView[]=investigationRows.map((row)=>{
    const questions=rowsFor((questionsResult.data??[]) as Array<any>,row.id).map((item)=>({id:item.id,question:item.question,rationale:item.rationale,evidenceNeeded:item.evidence_needed,status:item.status,answer:item.answer,confidence:item.confidence}));
    const evidence:InvestigationEvidenceView[]=rowsFor((evidenceResult.data??[]) as Array<any>,row.id).map((item)=>({id:item.id,statementType:item.statement_type,role:item.evidence_role,sourceType:item.source_type,statement:item.statement,verificationState:item.verification_state,observedAt:item.observed_at,createdAt:item.created_at}));
    const mechanisms:CausalMechanismView[]=rowsFor((mechanismsResult.data??[]) as Array<any>,row.id).map((item)=>({id:item.id,title:item.title,description:item.description,status:item.status,confidence:item.confidence,analystNotes:item.analyst_notes,evidence:((mechanismLinksResult.data??[]) as Array<any>).filter((link)=>link.mechanism_id===item.id).map((link)=>({evidenceId:link.investigation_evidence_id,role:link.evidence_role,rationale:link.rationale}))}));
    const options:InterventionOptionView[]=rowsFor(optionRows,row.id).map((item)=>({id:item.id,category:item.category,title:item.title,description:item.description,status:item.status,expectedOutcome:item.expected_operational_outcome,expectedImpact:item.expected_impact_label,expectedImpactBasis:item.expected_impact_basis,simplestReliableRationale:item.simplest_reliable_rationale,costAmount:numeric(item.implementation_cost_amount),costCurrency:item.implementation_cost_currency,costEvidenceState:item.cost_evidence_state,evaluations:((evaluationsResult.data??[]) as Array<any>).filter((entry)=>entry.option_id===item.id).map((entry)=>({dimension:entry.dimension,rating:entry.rating,rationale:entry.rationale}))}));
    const recommendationRow=((recommendationsResult.data??[]) as Array<any>).find((item)=>item.investigation_id===row.id);
    const recommendation:RecommendationView|null=recommendationRow?{id:recommendationRow.id,selectedOptionId:recommendationRow.selected_option_id,selectedOptionTitle:recommendationRow.selected_option_id?optionNames.get(recommendationRow.selected_option_id)??null:null,status:recommendationRow.status,rationale:recommendationRow.rationale,simplestReliableRationale:recommendationRow.simplest_reliable_rationale,expectedOutcome:recommendationRow.expected_operational_outcome,risks:recommendationRow.risks??[],assumptions:recommendationRow.assumptions??[],economicContext:recommendationRow.economic_context,measurementPlans:((plansResult.data??[]) as Array<any>).filter((item)=>item.recommendation_id===recommendationRow.id).map((item)=>({id:item.id,metricName:item.metric_name,unit:item.unit,baseline:numeric(item.baseline_value),target:numeric(item.target_value),window:item.measurement_window,dataSource:item.data_source,verificationMethod:item.verification_method})),alternatives:((alternativesResult.data??[]) as Array<any>).filter((item)=>item.recommendation_id===recommendationRow.id).map((item)=>({optionId:item.option_id,optionTitle:optionNames.get(item.option_id)??"Intervention option",rationale:item.rationale})),reviewedAt:recommendationRow.reviewed_at}:null;
    const openQuestionCount=questions.filter((item)=>item.status==="open").length;
    const unknowns=(row.unknowns??[]) as string[];
    const supportedMechanisms=mechanisms.filter((item)=>item.status==="supported");
    const mechanismEvidence=supportedMechanisms.flatMap((item)=>item.evidence);
    const confidence=causalConfidence({supporting:mechanismEvidence.filter((item)=>item.role==="supporting").length,counterevidence:mechanismEvidence.filter((item)=>item.role==="counterevidence").length,unknowns:unknowns.length,independentSources:new Set(evidence.map((item)=>item.sourceType)).size,temporalAlignment:evidence.filter((item)=>item.observedAt).length>=2,mappingQuality:row.step_id||row.system_id?"high":"moderate"});
    return {id:row.id,organizationId:row.organization_id,organizationName,constraintId:row.constraint_id,constraintName:constraintNames.get(row.constraint_id)??"Confirmed constraint",status:row.status,objective:row.objective,ownerName:ownerNames.get(row.owner_membership_id)??"Delaro reviewer",processName:processNames.get(row.process_id)??"Mapped process",stepName:row.step_id?stepNames.get(row.step_id)??null:null,systemName:row.system_id?systemNames.get(row.system_id)??null:null,knownFacts:row.known_facts??[],unknowns,analystConclusion:row.analyst_conclusion,closureReason:row.closure_reason,updatedAt:row.updated_at,openQuestionCount,evidenceCompleteness:evidenceCompleteness({evidence,openQuestions:openQuestionCount,unknowns:unknowns.length}),confidence,questions,evidenceRequests:rowsFor((requestsResult.data??[]) as Array<any>,row.id).map((item)=>({id:item.id,title:item.title,description:item.description,category:item.data_category,status:item.status,clientVisible:item.client_visible})),evidence,mechanisms,options,recommendation,events:rowsFor((eventsResult.data??[]) as Array<any>,row.id).map((item)=>({id:item.id,type:item.event_type,summary:item.summary,createdAt:item.created_at}))};
  });
  const investigated=new Set(investigationRows.map((row)=>row.constraint_id));
  const eligibleConstraints=constraintRows.filter((row)=>!investigated.has(row.id)).map((row)=>({id:row.id as string,name:row.issue_description as string,processName:processNames.get(row.process_id as string)??"Mapped process"}));
  return {organizations,selectedOrganizationId,investigations:views,eligibleConstraints,editable:true};
}

export async function getRecommendationQueue(organizationId?:string){
  const workspace=await getInvestigationWorkspace({organizationId});
  return {...workspace,recommendations:workspace.investigations.flatMap((investigation)=>investigation.recommendation?[{investigation,recommendation:investigation.recommendation}]:[])};
}
