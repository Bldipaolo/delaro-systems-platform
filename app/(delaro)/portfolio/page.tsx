import {valueGroups,number,money} from "@/lib/operating/analytics";
import Link from "next/link";
import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {compareRecords} from "@/lib/portfolio/action-center";
import {ClientRollup,Destination} from "@/components/operating/internal";
export default async function PortfolioPage() {
  const clients=await portfolioAnalytics();
  const actions=clients.flatMap(c=>c.records.filter(r=>r.section==="action").map(r=>({c,r}))).sort((a,b)=>compareRecords(a.r,b.r));
  const comparisons=valueGroups(clients.flatMap(c=>c.analytics.amounts.map(a=>({...a,workflow:c.id})))).map(group=>{
    const totals=new Map<string,number>();
    for(const a of group) totals.set(a.workflow!, (totals.get(a.workflow!)??0)+a.amount);
    return {category:group[0].category,currency:group[0].currency,rows:[...totals].sort((a,b)=>b[1]-a[1])};
  }).filter(group=>group.rows.length>1);
  return <main className="content op-dashboard"><header><h1>Portfolio</h1><Link href="/clients">Manage clients →</Link></header>
    {clients.map(c=><ClientRollup key={c.id} c={c}/>)}{!clients.length&&<p>No active client workspaces.</p>}
    {comparisons.map(g=><section key={g.category+g.currency}><h2>Verified {g.category.replaceAll("_"," ")} by client</h2><small>Cumulative · {g.currency}</small>
      {g.rows.map(([id,value])=><div className="op-rank" key={id}><Link href={"/internal/fleet?client="+id}>{clients.find(c=>c.id===id)?.name} →</Link><strong>{money(value,g.currency)}</strong>
        {value>0 && <i style={{width:number(100*value/g.rows[0][1])+"%"}}/>}</div>)}</section>)}
    <section><header><h2>Needs attention</h2><Link href="/portfolio/review">All reviews →</Link></header>
    {actions.slice(0,4).map(({c,r})=><article className="op-flow" key={c.id+r.kind+r.record_id}><div><small>{c.name} · {r.subject}</small><h3>{r.title}</h3></div><div><p>{r.reason}</p><Destination c={c} href={r.href}>Review →</Destination></div></article>)}{!actions.length&&<p>No reviews pending.</p>}</section>
    <details><summary>Consulting tools</summary><nav className="op-links">{[["Operations","/internal/operations"],["Constraints","/internal/constraints"],["Opportunities","/opportunities"],["Intelligence","/internal/intelligence"],["Business cases","/internal/business-cases"],["Improvements","/internal/initiatives"],["Implementations","/internal/implementations"],["Decisions","/internal/decisions"]].map(([label,href])=><Link href={href} key={href}>{label}</Link>)}</nav></details>
  </main>;
}
