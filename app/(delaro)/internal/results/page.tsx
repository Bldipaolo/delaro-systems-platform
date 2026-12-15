import {getInternalEconomicImpact} from "@/lib/data/economic-impact";
import {money} from "@/lib/operating/analytics";
import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {ImpactFigures} from "@/components/operating/workspace";
import {Destination} from "@/components/operating/internal";
export default async function Results() {
  const clients=await portfolioAnalytics();
  const finance=new Map<string,Awaited<ReturnType<typeof getInternalEconomicImpact>>>();
  for(let i=0;i<clients.length;i+=4) await Promise.all(clients.slice(i,i+4).map(async c=>finance.set(c.id,await getInternalEconomicImpact(c.id))));
  return <main className="content op-dashboard"><h1>Measurement &amp; value</h1>{clients.map(c=><article key={c.id}><h2>{c.name}</h2><ImpactFigures data={c.analytics} internalOrg={c.id}/>
    <p>{c.analytics.flows.filter(f=>!c.analytics.amounts.some(a=>a.workflow===f.id)).length} workflows awaiting verified value</p>
    {finance.get(c.id)?.models.filter(m=>m.valid).map(m=><details className="model-audit" key={m.id}><summary>{m.name} · Value stages</summary><dl>
      {([["Estimated annual",m.expectedAnnualValue],["Observed",m.observedEconomicValue],["Realized",m.realizedValue],["Verified realized",m.verifiedRealizedValue]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value==null?"Pending":money(value,m.currencyCode)}</dd></div>)}</dl></details>)}
    <nav className="op-links"><Destination c={c} href="/measurement">Measurement workbench →</Destination><Destination c={c} href="/internal/value-realization">Value models &amp; estimates →</Destination></nav></article>)}</main>;
}
