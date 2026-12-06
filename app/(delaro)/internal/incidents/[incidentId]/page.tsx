import { notFound } from "next/navigation";
import { InternalIncidentDetail } from "@/components/incidents/incident-views";
import { getInternalIncident, getInternalIncidents } from "@/lib/data/incidents";

export default async function IncidentDetailPage({params}:{params:Promise<{incidentId:string}>}){
  const incident=await getInternalIncident((await params).incidentId); if(!incident) notFound();
  const workspace=await getInternalIncidents({organizationId:incident.organizationId});
  return <InternalIncidentDetail incident={incident} owners={workspace.owners}/>;
}
