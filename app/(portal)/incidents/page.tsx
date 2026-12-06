import { ClientIncidents } from "@/components/incidents/incident-views";
import { getClientIncidents } from "@/lib/data/incidents";

export default async function IncidentsPage(){return <ClientIncidents incidents={await getClientIncidents({includeClosed:true})}/>;}
