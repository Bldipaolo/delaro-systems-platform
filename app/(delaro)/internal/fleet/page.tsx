import Link from "next/link";
import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {FlowRow} from "@/components/operating/workspace";
import {health,usage,valueGroups} from "@/lib/operating/analytics";

export default async function Fleet({searchParams}:{searchParams:Promise<{client?:string;q?:string;sort?:string;problems?:string;status?:string}>}) {
  const [clients,p]=await Promise.all([portfolioAnalytics(),searchParams]);
  const groups=new Set(clients.flatMap(c=>valueGroups(c.analytics.amounts).map(g=>g[0].category+"|"+g[0].currency)));
  const rows=clients.flatMap(c=>c.analytics.flows.map(f=>({c,f}))).filter(({c,f})=>(!p.client||c.id===p.client)&&
    (!p.status||health(f)===p.status)&&(!p.problems||health(f)!=="Healthy")&&(!p.q||(c.name+" "+f.name).toLowerCase().includes(p.q.trim().toLowerCase())));
  const amount=(r:typeof rows[number])=>r.c.analytics.amounts.filter(a=>a.workflow===r.f.id&&a.category+"|"+a.currency===p.sort).reduce<number|null>((n,a)=>(n??0)+a.amount,null);
  rows.sort((a,b)=>{
    if(p.sort==="process-hours"){
      const hours=(row:typeof a)=>{const samples=row.c.analytics.time.filter(t=>t.workflow===row.f.id);return samples.length?samples.reduce((sum,r)=>sum+r.hours,0):-Infinity};
      return hours(b)-hours(a);
    }
    if(p.sort==="usage")return usage([b.f]).runs-usage([a.f]).runs;
    if(p.sort==="health")return Number(health(a.f)==="Healthy")-Number(health(b.f)==="Healthy")||health(a.f).localeCompare(health(b.f));
    if(p.sort&&groups.has(p.sort))return (amount(b)??-1)-(amount(a)??-1);
    return a.c.name.localeCompare(b.c.name)||a.f.name.localeCompare(b.f.name);
  });
  return <main className="content op-dashboard"><header><h1>Workflows</h1><Link href="/internal/workflows#connect-workflow">Connect workflow →</Link></header>
    <form className="op-filter"><label>Search<input name="q" defaultValue={p.q} placeholder="Client or workflow"/></label><label>Client<select name="client" defaultValue={p.client}><option value="">All clients</option>{clients.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
      <label>Sort by<select name="sort" defaultValue={p.sort??"client"}><option value="client">Client name</option><option value="process-hours">Verified process hours reduced</option><option value="health">Workflow health</option><option value="usage">Execution volume</option>{[...groups].map(k=><option key={k} value={k}>Verified {k.replaceAll("_"," ").replace("|"," · ")}</option>)}</select></label>
      <label>Status<select name="status" defaultValue={p.status}><option value="">All statuses</option>{["Healthy","Needs attention","Reporting stale","Awaiting connection","Disabled"].map(s=><option key={s}>{s}</option>)}</select></label><button>Apply</button></form>
    {rows.map(({c,f})=><section key={f.id}><small>{c.name}</small><FlowRow flow={f} data={c.analytics} internalOrg={c.id}/></section>)}{!rows.length&&<p>No workflows match this selection.</p>}
    <Link href="/internal/workflows">Connection settings →</Link></main>;
}
