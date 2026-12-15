import {Spark} from "./spark";
import Link from "next/link";
import {openClientRecord} from "@/app/(delaro)/portfolio/actions";
import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {health,number,usage,valueLabel} from "@/lib/operating/analytics";
import {Kpi,timeLabel} from "./workspace";

type Client=Awaited<ReturnType<typeof portfolioAnalytics>>[number];
export function Destination({c,href,children}:{c:Client;href:string;children:React.ReactNode}) {
  return c.active?<Link href={href}>{children}</Link>:<form action={openClientRecord.bind(null,c.id,href)}><button>{children}</button></form>;
}
export function ClientRollup({c}:{c:Client}) {
  const a=c.analytics, monthly=usage(a.flows,a.month), time=timeLabel(a,a.month);
  const problems=a.flows.filter(f=>health(f)!=="Healthy").length;
  return <article className="op-client"><header><h2>{c.name}</h2><Link href={"/internal/fleet?client="+c.id}>Open workflows →</Link></header>
    <p>{a.flows.length? `${a.flows.length} workflow${a.flows.length===1?"":"s"} · ${a.flows.length-problems} healthy`:"No workflows registered"} · {a.issues?a.issues+(a.issues===1?" active issue":" active issues"):"No active incidents or material signals"}</p>
    <Spark flows={a.flows}/><dl className="op-kpis"><Kpi label="Executions this month" value={number(monthly.runs)} note={monthly.reliability===null?undefined:number(monthly.reliability)+"% successful"}/><Kpi label="Time impact this month" value={time.value} note={time.note}/>
      <Kpi label="Verified value this month" value={valueLabel(a.amounts.filter(v=>v.month===a.month))}/><Kpi label="Verified value to date" value={valueLabel(a.amounts)}/></dl>
    {c.records.filter(r=>r.kind==="baseline").slice(0,2).map(r=><p key={r.record_id}>{r.subject} · Baseline ready for review</p>)}</article>;
}
