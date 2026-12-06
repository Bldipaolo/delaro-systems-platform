import { InternalPage } from "@/components/internal/methodology";
import { InternalIncidentWorkspace } from "@/components/incidents/incident-views";
import { getInternalIncidents } from "@/lib/data/incidents";
import type { IncidentFilters, IncidentSeverity, IncidentStatus } from "@/lib/incidents/types";

const first=(value:string|string[]|undefined)=>Array.isArray(value)?value[0]:value;
export default async function IncidentsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=await searchParams; const severity=first(params.severity); const status=first(params.status); const before=first(params.before);
  const filters:IncidentFilters={organizationId:first(params.organization),ownerId:first(params.owner),workflowId:first(params.workflow),sourceId:first(params.source),processId:first(params.process),
    severity:(["low","medium","high","critical"] as string[]).includes(severity??"")?severity as IncidentSeverity:undefined,
    status:(["open","acknowledged","investigating","mitigating","monitoring","resolved","closed","dismissed"] as string[]).includes(status??"")?status as IncidentStatus:undefined,
    before:before&&Number.isFinite(Date.parse(before))?before:undefined};
  const workspace=await getInternalIncidents(filters);
  return <InternalPage stage="Deliver / operational response" title="Incidents" description="Coordinate ownership, response, recovery, and reviewed client communication for active operational conditions." demo={workspace.demo}><InternalIncidentWorkspace workspace={workspace} filters={filters}/></InternalPage>;
}
