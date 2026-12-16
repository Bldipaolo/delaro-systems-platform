import { z } from "zod";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { isSupabaseConfigured, requireCurrentUserContext, requireInternalUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { demoIncidents } from "@/lib/incidents/demo";
import type { IncidentClientUpdate, IncidentDetail, IncidentFilters, IncidentSummary, IncidentWorkspace } from "@/lib/incidents/types";

type DatabaseClient = NonNullable<Awaited<ReturnType<typeof createClient>>>;
type InternalRow = {
  id:string; organization_id:string; reference:string; title:string; client_summary:string; severity:IncidentSummary["severity"];
  status:IncidentSummary["status"]; category:IncidentSummary["category"]; source_type:IncidentSummary["sourceType"];
  owner_membership_id:string|null; detected_at:string; acknowledged_at:string|null; investigation_started_at:string|null; mitigated_at:string|null; resolved_at:string|null; closed_at:string|null; recurrence_count:number;
  significant:boolean;
  client_visibility:"internal_only"|"reviewed"|"client_visible"; workflow_id:string|null; measurement_source_id:string|null;
  system_id:string|null; process_id:string|null; operational_area_id:string|null; metric_id:string|null;
};

const internalFields="id,organization_id,reference,title,client_summary,severity,status,category,source_type,owner_membership_id,detected_at,acknowledged_at,investigation_started_at,mitigated_at,resolved_at,closed_at,recurrence_count,significant,client_visibility,workflow_id,measurement_source_id,system_id,process_id,operational_area_id,metric_id";

async function relatedNames(client:DatabaseClient, rows:InternalRow[], clientSafe=false) {
  const ids=(key:keyof InternalRow)=>[...new Set(rows.flatMap((row)=>typeof row[key]==="string"?[row[key] as string]:[]))];
  const ownerIds=ids("owner_membership_id"), workflowIds=ids("workflow_id"), sourceIds=ids("measurement_source_id"), systemIds=ids("system_id");
  const processIds=ids("process_id"), areaIds=ids("operational_area_id"), metricIds=ids("metric_id"), incidentIds=ids("id");
  const [memberships,workflows,sources,systems,processes,areas,metrics,updates]=await Promise.all([
    ownerIds.length?client.from("organization_memberships").select("id,user_id").in("id",ownerIds):Promise.resolve({data:[],error:null}),
    workflowIds.length?client.from("implementation_workflows").select("id,workflow_name").in("id",workflowIds):Promise.resolve({data:[],error:null}),
    sourceIds.length?client.from("measurement_sources").select("id,name").in("id",sourceIds):Promise.resolve({data:[],error:null}),
    systemIds.length?client.from("systems").select("id,name").in("id",systemIds):Promise.resolve({data:[],error:null}),
    processIds.length?client.from("processes").select("id,name").in("id",processIds):Promise.resolve({data:[],error:null}),
    areaIds.length?client.from("operational_areas").select("id,name").in("id",areaIds):Promise.resolve({data:[],error:null}),
    metricIds.length?client.from("measurement_metrics").select("id,name").in("id",metricIds):Promise.resolve({data:[],error:null}),
    incidentIds.length?(clientSafe
      ?client.from("client_incident_updates").select("update_id,incident_id,update_type,title,summary,published_at").in("incident_id",incidentIds).order("published_at",{ascending:false})
      :client.from("incident_client_updates").select("id,incident_id,update_type,title,summary,published_at").in("incident_id",incidentIds).eq("publication_status","published").order("published_at",{ascending:false})):Promise.resolve({data:[],error:null}),
  ]);
  const error=[memberships,workflows,sources,systems,processes,areas,metrics,updates].find((result)=>result.error)?.error;
  if(error) throw new Error("Unable to load incident relationships.");
  const memberRows=(memberships.data??[]) as Array<{id:string;user_id:string}>;
  const userIds=[...new Set(memberRows.map((row)=>row.user_id))];
  const profiles=userIds.length?await client.from("profiles").select("id,full_name,email").in("id",userIds):{data:[],error:null};
  if(profiles.error) throw new Error("Unable to load incident owners.");
  const profileNames=new Map((profiles.data??[]).map((row)=>[row.id,row.full_name??row.email]));
  const owners=new Map(memberRows.map((row)=>[row.id,profileNames.get(row.user_id)??"Delaro team member"]));
  const names=(data:unknown)=>new Map(((data??[]) as Array<{id:string;name:string}>).map((item)=>[item.id,item.name]));
  const latestUpdates=new Map<string,IncidentClientUpdate>();
  for(const update of (updates.data??[]) as Array<{id?:string;update_id?:string;incident_id:string;update_type:string;title:string;summary:string;published_at:string}>){
    if(!latestUpdates.has(update.incident_id)) latestUpdates.set(update.incident_id,{id:update.id??update.update_id??"published-update",type:update.update_type,title:update.title,summary:update.summary,publishedAt:update.published_at});
  }
  return {owners,workflows:new Map((workflows.data??[]).map((item)=>[item.id,item.workflow_name])),sources:names(sources.data),systems:names(systems.data),processes:names(processes.data),areas:names(areas.data),metrics:names(metrics.data),latestUpdates};
}

function summary(row:InternalRow, organizationNames:Map<string,string>, related:Awaited<ReturnType<typeof relatedNames>>):IncidentSummary {
  return {id:row.id,organizationId:row.organization_id,organizationName:organizationNames.get(row.organization_id)??"Client organization",reference:row.reference,title:row.title,summary:row.client_summary,
    severity:row.severity,status:row.status,category:row.category,sourceType:row.source_type,ownerMembershipId:row.owner_membership_id,
    ownerName:row.owner_membership_id?related.owners.get(row.owner_membership_id)??null:null,detectedAt:row.detected_at,acknowledgedAt:row.acknowledged_at,investigationStartedAt:row.investigation_started_at,mitigatedAt:row.mitigated_at,resolvedAt:row.resolved_at,closedAt:row.closed_at,
    recurrenceCount:row.recurrence_count,clientVisible:row.client_visibility==="client_visible",latestClientUpdate:related.latestUpdates.get(row.id)??null,significant:row.significant,
    workflowId:row.workflow_id,workflowName:row.workflow_id?related.workflows.get(row.workflow_id)??null:null,
    sourceId:row.measurement_source_id,sourceName:row.measurement_source_id?related.sources.get(row.measurement_source_id)??null:null,
    systemId:row.system_id,systemName:row.system_id?related.systems.get(row.system_id)??null:null,
    processId:row.process_id,processName:row.process_id?related.processes.get(row.process_id)??null:null,
    areaId:row.operational_area_id,areaName:row.operational_area_id?related.areas.get(row.operational_area_id)??null:null,
    metricId:row.metric_id,metricName:row.metric_id?related.metrics.get(row.metric_id)??null:null};
}

export async function getInternalIncidents(filters:IncidentFilters={}):Promise<IncidentWorkspace>{
  if(!isSupabaseConfigured()) return {incidents:demoIncidents,organizations:[{id:"demo-northstar",name:"Northstar Manufacturing"}],selectedOrganizationId:"demo-northstar",owners:[{id:"demo-owner",name:"Maya Chen"}],hasMore:false,demo:true};
  const context=await requireInternalUserContext();
  if(!context) return {incidents:[],organizations:[],selectedOrganizationId:"",owners:[],hasMore:false,demo:false};
  const allowed=context.memberships.filter((item)=>canViewInternalWorkspace(item.role));
  const allowedIds=new Set(allowed.map((item)=>item.organizationId));
  const organizationId=filters.organizationId&&allowedIds.has(filters.organizationId)?filters.organizationId:context.organization.id;
  if(!allowedIds.has(organizationId)) throw new Error("Internal organization access required.");
  const client=await createClient(); if(!client) throw new Error("Incident management is unavailable.");
  let query=client.from("incidents").select(internalFields).eq("organization_id",organizationId).order("detected_at",{ascending:false}).order("id",{ascending:false}).limit(101);
  if(filters.severity) query=query.eq("severity",filters.severity); if(filters.status) query=query.eq("status",filters.status);
  if(filters.ownerId) query=query.eq("owner_membership_id",filters.ownerId); if(filters.workflowId) query=query.eq("workflow_id",filters.workflowId);
  if(filters.sourceId) query=query.eq("measurement_source_id",filters.sourceId); if(filters.processId) query=query.eq("process_id",filters.processId);
  if(filters.before) query=query.lt("detected_at",filters.before);
  const {data,error}=await query; if(error) throw new Error("Unable to load incidents.");
  const rows=((data??[]) as InternalRow[]); const page=rows.slice(0,100); const related=await relatedNames(client,page);
  const organizationNames=new Map(context.organizations.map((item)=>[item.id,item.name]));
  return {incidents:page.map((row)=>summary(row,organizationNames,related)),organizations:context.organizations.filter((item)=>allowedIds.has(item.id)).map(({id,name})=>({id,name})),selectedOrganizationId:organizationId,
    owners:[...related.owners].map(([id,name])=>({id,name})),hasMore:rows.length>100,demo:false};
}

export async function getInternalIncident(incidentId:string):Promise<IncidentDetail|null>{
  if(!isSupabaseConfigured()) return demoIncidents.find((item)=>item.id===incidentId)??null;
  if(!z.string().uuid().safeParse(incidentId).success) return null;
  const context=await requireInternalUserContext(); if(!context) return null;
  const client=await createClient(); if(!client) throw new Error("Incident management is unavailable.");
  const {data,error}=await client.from("incidents").select(internalFields).eq("id",incidentId).maybeSingle();
  if(error) throw new Error("Unable to load the incident."); if(!data) return null;
  const row=data as InternalRow; const allowed=context.memberships.some((item)=>item.organizationId===row.organization_id&&canViewInternalWorkspace(item.role));
  if(!allowed) return null;
  const [details,events,notes,mitigations,updates,recovery,links,review,followUps,runbookLinks]=await Promise.all([
    client.from("incident_internal_details").select("internal_description,root_cause_status,root_cause_summary").eq("organization_id",row.organization_id).eq("incident_id",incidentId).maybeSingle(),
    client.from("incident_events").select("id,event_type,summary,actor_membership_id,occurred_at").eq("organization_id",row.organization_id).eq("incident_id",incidentId).order("occurred_at",{ascending:false}).limit(250),
    client.from("incident_notes").select("id,note_type,note,actor_membership_id,created_at").eq("organization_id",row.organization_id).eq("incident_id",incidentId).order("created_at",{ascending:false}).limit(100),
    client.from("incident_mitigations").select("id,action_taken,reason,observed_result,evidence_reference,actor_membership_id,occurred_at").eq("organization_id",row.organization_id).eq("incident_id",incidentId).order("occurred_at",{ascending:false}).limit(100),
    client.from("incident_client_updates").select("id,update_type,title,summary,published_at").eq("organization_id",row.organization_id).eq("incident_id",incidentId).eq("publication_status","published").order("published_at",{ascending:false}).limit(50),
    client.from("incident_recovery_observations").select("id,evidence_type,evidence_reference,summary,observed_at").eq("organization_id",row.organization_id).eq("incident_id",incidentId).order("observed_at",{ascending:false}).limit(100),
    client.from("incident_signal_links").select("signal_id").eq("organization_id",row.organization_id).eq("incident_id",incidentId),
    client.from("incident_post_incident_reviews").select("id,status,summary,impact,timeline_summary,what_happened,contributing_factors,what_worked,what_failed,prevention_opportunities,completed_at").eq("organization_id",row.organization_id).eq("incident_id",incidentId).maybeSingle(),
    client.from("incident_follow_up_actions").select("id,action_type,title,description,status,owner_membership_id,due_date").eq("organization_id",row.organization_id).eq("incident_id",incidentId).order("created_at",{ascending:false}),
    client.from("incident_runbook_links").select("runbook_id").eq("organization_id",row.organization_id).eq("incident_id",incidentId),
  ]);
  const failure=[details,events,notes,mitigations,updates,recovery,links,review,followUps,runbookLinks].find((item)=>item.error)?.error; if(failure) throw new Error("Unable to load incident response records.");
  const actorIds=[...new Set([...(events.data??[]),...(notes.data??[]),...(mitigations.data??[])].flatMap((item)=>item.actor_membership_id?[item.actor_membership_id]:[]))];
  const members=actorIds.length?await client.from("organization_memberships").select("id,user_id").eq("organization_id",row.organization_id).in("id",actorIds):{data:[],error:null};
  const userIds=[...new Set((members.data??[]).map((item)=>item.user_id))]; const profiles=userIds.length?await client.from("profiles").select("id,full_name,email").in("id",userIds):{data:[],error:null};
  const profileNames=new Map((profiles.data??[]).map((item)=>[item.id,item.full_name??item.email])); const actors=new Map((members.data??[]).map((item)=>[item.id,profileNames.get(item.user_id)??"Delaro team member"]));
  const signalIds=(links.data??[]).map((item)=>item.signal_id); const signalResult=signalIds.length?await client.from("operational_signals").select("id,title,business_summary,severity,status,last_observed_at").eq("organization_id",row.organization_id).in("id",signalIds):{data:[],error:null};
  const runbookIds=(runbookLinks.data??[]).map((item)=>item.runbook_id);
  const [runbookResult,stepResult]=await Promise.all([
    runbookIds.length?client.from("incident_runbooks").select("id,name,description,status,document_url").eq("organization_id",row.organization_id).in("id",runbookIds):Promise.resolve({data:[],error:null}),
    runbookIds.length?client.from("incident_runbook_steps").select("id,runbook_id,sequence,step_type,instruction,expected_result,approval_requirement").eq("organization_id",row.organization_id).in("runbook_id",runbookIds).order("sequence",{ascending:true}):Promise.resolve({data:[],error:null}),
  ]);
  if(runbookResult.error||stepResult.error) throw new Error("Unable to load incident runbooks.");
  const related=await relatedNames(client,[row]); const base=summary(row,new Map(context.organizations.map((item)=>[item.id,item.name])),related);
  return {...base,internalDescription:details.data?.internal_description??null,rootCauseStatus:details.data?.root_cause_status??"unknown",rootCauseSummary:details.data?.root_cause_summary??null,
    events:(events.data??[]).map((item)=>({id:String(item.id),type:item.event_type,summary:item.summary,occurredAt:item.occurred_at,actorName:item.actor_membership_id?actors.get(item.actor_membership_id)??null:null})),
    notes:(notes.data??[]).map((item)=>({id:item.id,type:item.note_type,note:item.note,actorName:actors.get(item.actor_membership_id)??"Delaro team member",createdAt:item.created_at})),
    mitigations:(mitigations.data??[]).map((item)=>({id:item.id,action:item.action_taken,reason:item.reason,result:item.observed_result,evidenceReference:item.evidence_reference,actorName:actors.get(item.actor_membership_id)??"Delaro team member",occurredAt:item.occurred_at})),
    clientUpdates:(updates.data??[]).map((item)=>({id:item.id,type:item.update_type,title:item.title,summary:item.summary,publishedAt:item.published_at})),
    recovery:(recovery.data??[]).map((item)=>({id:String(item.id),type:item.evidence_type,summary:item.summary,evidenceReference:item.evidence_reference,observedAt:item.observed_at})),
    signals:(signalResult.data??[]).map((item)=>({id:item.id,title:item.title,severity:item.severity,status:item.status,summary:item.business_summary,observedAt:item.last_observed_at})),
    postReview:review.data?{id:review.data.id,status:review.data.status,summary:review.data.summary,impact:review.data.impact,timelineSummary:review.data.timeline_summary,whatHappened:review.data.what_happened,contributingFactors:review.data.contributing_factors,whatWorked:review.data.what_worked,whatFailed:review.data.what_failed,preventionOpportunities:review.data.prevention_opportunities,completedAt:review.data.completed_at}:null,
    followUps:(followUps.data??[]).map((item)=>({id:item.id,type:item.action_type,title:item.title,description:item.description,status:item.status,ownerMembershipId:item.owner_membership_id,dueDate:item.due_date})),
    runbooks:(runbookResult.data??[]).map((book)=>({id:book.id,name:book.name,description:book.description,status:book.status,documentUrl:book.document_url,steps:(stepResult.data??[]).filter((step)=>step.runbook_id===book.id).map((step)=>({id:step.id,sequence:step.sequence,type:step.step_type,instruction:step.instruction,expectedResult:step.expected_result,approvalRequirement:step.approval_requirement}))}))};
}

export async function getClientIncidents(options:{includeClosed?:boolean;limit?:number;workflowId?:string;sourceId?:string}={}):Promise<IncidentSummary[]>{
  if (!isSupabaseConfigured()) return demoIncidents.filter(item =>
    item.clientVisible &&
    (!options.workflowId || item.workflowId === options.workflowId) &&
    (!options.sourceId || item.sourceId === options.sourceId) &&
    (options.includeClosed || !["closed", "dismissed"].includes(item.status))
  ).slice(0, options.limit);
  const context=await requireCurrentUserContext(); if(!context) return [];
  const client=await createClient(); if(!client) throw new Error("Operational health is unavailable.");
  let query=client.from("client_incidents").select("incident_id,organization_id,reference,title,summary,severity,status,workflow_id,measurement_source_id,system_id,process_id,operational_area_id,metric_id,started_at,resolved_at,updated_at").eq("organization_id",context.organization.id).order("started_at",{ascending:false});
  if(!options.includeClosed) query=query.in("status",["open","acknowledged","investigating","mitigating","monitoring","resolved"]); if(options.limit) query=query.limit(options.limit);
  if(options.workflowId) query=query.eq("workflow_id",options.workflowId); if(options.sourceId) query=query.eq("measurement_source_id",options.sourceId);
  const {data,error}=await query; if(error) throw new Error("Unable to load operational incidents.");
  const rows=(data??[]).map((item):InternalRow=>({id:item.incident_id,organization_id:item.organization_id,reference:item.reference,title:item.title,client_summary:item.summary,severity:item.severity,status:item.status,category:"other",source_type:"manual",owner_membership_id:null,detected_at:item.started_at,acknowledged_at:null,investigation_started_at:null,mitigated_at:null,resolved_at:item.resolved_at,closed_at:null,recurrence_count:0,significant:false,client_visibility:"client_visible",workflow_id:item.workflow_id,measurement_source_id:item.measurement_source_id,system_id:item.system_id,process_id:item.process_id,operational_area_id:item.operational_area_id,metric_id:item.metric_id}));
  const related=await relatedNames(client,rows,true);
  return rows.map((row)=>summary(row,new Map([[context.organization.id,context.organization.name]]),related));
}

export async function getClientIncident(incidentId:string){
  if(!z.string().uuid().safeParse(incidentId).success&&!incidentId.startsWith("demo-")) return null;
  const incidents=await getClientIncidents({includeClosed:true}); return incidents.find((item)=>item.id===incidentId)??null;
}
