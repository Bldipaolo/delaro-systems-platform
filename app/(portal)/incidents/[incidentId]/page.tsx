import { notFound } from "next/navigation";
import { ClientIncidentDetail } from "@/components/incidents/incident-views";
import { getClientIncident } from "@/lib/data/incidents";

export default async function IncidentPage({params}:{params:Promise<{incidentId:string}>}){
  const incident=await getClientIncident((await params).incidentId); if(!incident) notFound(); return <ClientIncidentDetail incident={incident}/>;
}
