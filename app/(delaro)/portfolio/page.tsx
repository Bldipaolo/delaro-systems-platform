import Link from "next/link";
import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {compareRecords} from "@/lib/portfolio/action-center";
import {ClientRollup,Destination} from "@/components/operating/internal";
export default async function PortfolioPage() {
  const clients=await portfolioAnalytics();
  const actions=clients.flatMap(c=>c.records.filter(r=>r.section==="action").map(r=>({c,r}))).sort((a,b)=>compareRecords(a.r,b.r));
  return <main className="content op-dashboard"><header><h1>Portfolio</h1><Link href="/clients">Manage clients →</Link></header>
    {clients.map(c=><ClientRollup key={c.id} c={c}/>)}{!clients.length&&<p>No active client workspaces.</p>}
    <section><header><h2>Needs attention</h2><Link href="/portfolio/review">All reviews →</Link></header>
    {actions.slice(0,4).map(({c,r})=><article className="op-flow" key={c.id+r.kind+r.record_id}><div><small>{c.name} · {r.subject}</small><h3>{r.title}</h3></div><div><p>{r.reason}</p><Destination c={c} href={r.href}>Review →</Destination></div></article>)}{!actions.length&&<p>No reviews pending.</p>}</section>
    <details><summary>Consulting tools</summary><nav className="op-links">{[["Operations","/internal/operations"],["Constraints","/internal/constraints"],["Opportunities","/opportunities"],["Intelligence","/internal/intelligence"],["Business cases","/internal/business-cases"],["Improvements","/internal/initiatives"],["Implementations","/internal/implementations"],["Decisions","/internal/decisions"]].map(([label,href])=><Link href={href} key={href}>{label}</Link>)}</nav></details>
  </main>;
}
