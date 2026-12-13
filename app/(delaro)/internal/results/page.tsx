import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {ImpactFigures} from "@/components/operating/workspace";
import {Destination} from "@/components/operating/internal";
export default async function Results() {
  const clients=await portfolioAnalytics();
  return <main className="content op-dashboard"><h1>Measurement &amp; value</h1>{clients.map(c=><article key={c.id}><h2>{c.name}</h2><ImpactFigures data={c.analytics}/>
    <p>{c.analytics.flows.filter(f=>!c.analytics.amounts.some(a=>a.workflow===f.id)).length} workflows awaiting verified value</p>
    <nav className="op-links"><Destination c={c} href="/measurement">Measurement workbench →</Destination><Destination c={c} href="/internal/value-realization">Value models &amp; estimates →</Destination></nav></article>)}</main>;
}
