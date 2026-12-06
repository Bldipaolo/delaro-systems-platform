import type { IncidentDetail } from "@/lib/incidents/types";

export const demoIncidents: IncidentDetail[] = [{
  id:"demo-incident-crm",organizationId:"demo-northstar",organizationName:"Northstar Manufacturing",reference:"DEMO-INC-1042",
  title:"CRM synchronization delay",summary:"New CRM records may be delayed while Delaro monitors restored synchronization.",
  severity:"high",status:"monitoring",category:"integration_failure",sourceType:"operational_signal",ownerMembershipId:"demo-owner",
  ownerName:"Maya Chen",detectedAt:"2026-12-05T14:02:00Z",acknowledgedAt:"2026-12-05T14:07:00Z",investigationStartedAt:"2026-12-05T14:10:00Z",mitigatedAt:"2026-12-05T14:26:00Z",resolvedAt:null,closedAt:null,recurrenceCount:0,clientVisible:true,significant:false,demo:true,
  workflowId:"demo-workflow-crm",workflowName:"CRM Sync Agent",sourceId:"demo-source-crm",sourceName:"CRM operational source",
  systemId:"demo-system-crm",systemName:"CRM",processId:"demo-process-intake",processName:"Lead intake",areaId:"demo-area-sales",areaName:"Sales",
  metricId:null,metricName:null,internalDescription:"Illustrative incident used only in demo mode.",rootCauseStatus:"under_investigation",rootCauseSummary:null,
  latestClientUpdate:{id:"demo-update-monitoring",type:"monitoring",title:"Monitoring",summary:"Synchronization has resumed and Delaro is monitoring for recurrence.",publishedAt:"2026-12-05T14:28:00Z"},
  clientUpdates:[{id:"demo-update-monitoring",type:"monitoring",title:"Monitoring",summary:"Synchronization has resumed and Delaro is monitoring for recurrence.",publishedAt:"2026-12-05T14:28:00Z"}],
  events:[
    {id:"demo-event-1",type:"opened",summary:"Incident opened after repeated synchronization failures.",occurredAt:"2026-12-05T14:02:00Z",actorName:"Maya Chen"},
    {id:"demo-event-2",type:"acknowledged",summary:"Response owner acknowledged the incident.",occurredAt:"2026-12-05T14:07:00Z",actorName:"Maya Chen"},
    {id:"demo-event-3",type:"recovery_observed",summary:"Two successful synchronization runs were observed.",occurredAt:"2026-12-05T14:25:00Z",actorName:null},
    {id:"demo-event-4",type:"monitoring_started",summary:"The incident moved to monitoring.",occurredAt:"2026-12-05T14:26:00Z",actorName:null},
  ],
  notes:[{id:"demo-note",type:"investigation",note:"Illustrative diagnostic note. No production system was affected.",actorName:"Maya Chen",createdAt:"2026-12-05T14:12:00Z"}],
  mitigations:[{id:"demo-mitigation",action:"Recorded a manual synchronization fallback.",reason:"Maintain record flow during the illustrative outage.",result:"The illustrative queue stabilized.",evidenceReference:"Demo sync run 1042",actorName:"Maya Chen",occurredAt:"2026-12-05T14:18:00Z"}],
  recovery:[{id:"demo-recovery",type:"source_healthy",summary:"Two illustrative source synchronizations completed successfully.",evidenceReference:"demo-sync-1042",observedAt:"2026-12-05T14:25:00Z"}],
  signals:[{id:"demo-signal-source",title:"CRM source unavailable",severity:"high",status:"resolved",summary:"Illustrative source-health signal.",observedAt:"2026-12-05T14:02:00Z"}],
  postReview:null,followUps:[],runbooks:[],
}];
