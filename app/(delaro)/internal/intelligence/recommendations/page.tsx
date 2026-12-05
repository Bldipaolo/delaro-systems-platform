import Link from "next/link";
import { IntelligenceSubnav } from "@/components/intelligence/intelligence-subnav";
import { signalDate, signalLabel } from "@/components/intelligence/signal-format";
import { InternalPage } from "@/components/internal/methodology";
import { getRecommendationQueue } from "@/lib/data/investigations";

type SearchParams=Promise<Record<string,string|string[]|undefined>>;
const first=(value:string|string[]|undefined)=>Array.isArray(value)?value[0]:value;

export default async function RecommendationsPage({searchParams}:{searchParams:SearchParams}){
  const params=await searchParams; const workspace=await getRecommendationQueue(first(params.organization));
  return <InternalPage stage="Diagnose / reviewed recommendations" title="Recommendations" description="Review intervention recommendations, measurement plans, and architecture readiness without converting forecasts into measured results." demo={workspace.investigations.some((item)=>item.demo)}>
    <IntelligenceSubnav current="recommendations"/>
    <form className="investigation-filter" method="get"><label>Client<select name="organization" defaultValue={workspace.selectedOrganizationId}>{workspace.organizations.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="submit">Apply</button></form>
    {workspace.recommendations.length?<section className="recommendation-ledger" aria-label="Reviewed recommendations">{workspace.recommendations.map(({investigation,recommendation})=><Link key={recommendation.id} href={`/internal/intelligence/investigations?organization=${investigation.organizationId}&id=${investigation.id}`}><span>{signalLabel(recommendation.status)}</span><strong>{recommendation.selectedOptionTitle??"Intervention not selected"}</strong><small>{investigation.organizationName} · {investigation.constraintName}</small><time dateTime={recommendation.reviewedAt??investigation.updatedAt}>{recommendation.reviewedAt?signalDate(recommendation.reviewedAt):"Review pending"}</time></Link>)}</section>:<section className="signal-empty"><h2>No recommendations are ready for review</h2><p>Recommendations appear only after a confirmed constraint has an investigation and at least one intervention option. Insufficient evidence should remain an open investigation.</p></section>}
  </InternalPage>;
}
