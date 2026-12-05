import { InvestigationWorkspace } from "@/components/intelligence/investigation-workspace";
import { InternalPage } from "@/components/internal/methodology";
import { getInvestigationWorkspace } from "@/lib/data/investigations";
import type { InvestigationStatus } from "@/lib/investigations/types";

type SearchParams=Promise<Record<string,string|string[]|undefined>>;
const first=(value:string|string[]|undefined)=>Array.isArray(value)?value[0]:value;
const statuses:InvestigationStatus[]=["open","gathering_evidence","analyzing","ready_for_recommendation","closed","rejected_no_action"];

export default async function InvestigationsPage({searchParams}:{searchParams:SearchParams}){
  const params=await searchParams; const status=first(params.status);
  const workspace=await getInvestigationWorkspace({organizationId:first(params.organization),status:statuses.includes(status as InvestigationStatus)?status:undefined});
  return <InternalPage stage="Diagnose / investigation" title="Investigations" description="Structure the evidence needed to understand a confirmed constraint before selecting an intervention." demo={workspace.investigations.some((item)=>item.demo)}>
    <InvestigationWorkspace workspace={workspace} selectedId={first(params.id)} statusFilter={status}/>
  </InternalPage>;
}
