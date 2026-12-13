import {Reading} from "./reading";
import {Spark} from "./spark";
import {connectionState} from "@/lib/workflow-observability/types";
import Link from "next/link";
import {contribution,health,money,number,timeGroups,usage,valueGroups,valueLabel,type WorkspaceAnalytics,type Flow} from "@/lib/operating/analytics";
import {Trend,Volume} from "./charts";

export function Kpi({label,value,note,animate=true}:{label:string;value:string;note?:string;animate?:boolean}) {
  return <div><dt>{label}</dt><dd data-pending={value==="Pending"}>{animate?<Reading value={value}/>:value}</dd>{note&&<small>{note}</small>}</div>;
}
export function timeLabel(data:WorkspaceAnalytics,month?:string) {
  const groups=timeGroups(data).map(([name,rows])=>({name,rows:rows.filter(r=>!month||r.month===month)})).filter(g=>g.rows.length);
  if(!groups.length) return {value:"Pending",note:"Time savings awaiting evidence"};
  if(groups.length>1) return {value:`${groups.length} measures`,note:"See time by measure"};
  return {value:number(groups[0].rows.reduce((n,v)=>n+v.value,0))+" h",note:groups[0].name};
}
export function Hero({data}:{data:WorkspaceAnalytics}) {
  const month=usage(data.flows,data.month), time=timeLabel(data,data.month);
  return <dl className="op-kpis"><Kpi label="Live workflows" value={number(data.flows.filter(f=>["connected","degraded"].includes(connectionState(f.state,f.reported))).length)} note={data.flows.length+" monitored"}/>
    <Kpi label="Executions this month" value={number(month.runs)} note={month.reliability===null?"Awaiting completed runs":number(month.reliability)+"% successful"}/>
    <Kpi label="Time impact this month" value={time.value} note={time.note}/>
    <Kpi label="Verified value to date" value={valueLabel(data.amounts)} note={data.amounts.length?"Completed measurement periods":"Financial value not yet established"}/></dl>;
}
export function FlowRow({flow,data,internalOrg}:{flow:Flow;data:WorkspaceAnalytics;internalOrg?:string}) {
  const usageData=usage([flow]),amounts=data.amounts.filter(a=>a.workflow===flow.id);
  const time=timeLabel({...data,flows:[flow],time:data.time.filter(t=>t.workflow===flow.id),amounts});
  return <article className="op-flow"><div><small className="op-health" data-state={health(flow)}>{health(flow)}</small><h3><Link href={internalOrg?`/internal/workflows/${flow.id}?organizationId=${internalOrg}`:`/workflows/${flow.id}`}>{flow.name} →</Link></h3>
    {flow.purpose && <p>{flow.purpose}</p>}<Spark flows={[flow]}/></div><dl><Kpi animate={false} label="Executions" value={number(usageData.runs)}/><Kpi animate={false} label="Successful" value={usageData.reliability===null?"Pending":number(usageData.reliability)+"%"}/>
    <Kpi animate={false} label="Time impact" value={time.value} note={time.value!=="Pending"?time.note:undefined}/><Kpi animate={false} label="Verified value" value={valueLabel(amounts)}/></dl></article>;
}
export function ImpactFigures({data,example=false}:{data:WorkspaceAnalytics;example?:boolean}) {
  const groups=valueGroups(data.amounts), times=timeGroups(data), time=timeLabel(data);
  return <><dl className="op-kpis"><Kpi label={example?"Example value to date":"Verified value to date"} value={valueLabel(data.amounts)}/><Kpi label={example?"Example value in June":"Verified value this month"} value={valueLabel(data.amounts.filter(a=>a.month===data.month))}/>
    <Kpi label="Time impact to date" value={time.value} note={time.note}/></dl>
    <section><h2>Value created over time</h2>{groups.length?groups.map(g=><Trend key={g[0].category+g[0].currency} title={(example?"Example · ":"")+g[0].category.replaceAll("_"," ")} currency={g[0].currency} records={g.map(a=>({month:a.month,value:a.amount}))}/>):<p className="op-empty">Financial value is awaiting a verified realization period.</p>}</section>
    <section><h2>Time impact over time</h2>{times.length?times.map(([label,records])=><Trend key={label} title={(example?"Example · ":"")+label} records={records}/>):<p className="op-empty">A verified process baseline or documented labor or capacity measurement is needed to calculate hours saved.</p>}</section>
    <section><h2>{example?"Example workflow contribution":"Workflow contribution"}</h2>{groups.length?groups.map(g=>{
      const ranked=contribution(g);return <div key={g[0].category+g[0].currency}><h3>{g[0].category.replaceAll("_"," ")} · {g[0].currency}</h3>{ranked.length?ranked.map(r=><div className="op-rank" key={r.id}><span>{data.flows.find(f=>f.id===r.id)?.name}</span><strong>{money(r.value,g[0].currency)}</strong><small>{r.share===null?"":number(100*r.share)+"%"}</small><i style={{width:100*(r.share??0)+"%"}}/></div>):<p>Workflow attribution is incomplete for this category.</p>}</div>
    }):<p className="op-empty">Contributions appear when verified value can be attributed to a workflow.</p>}</section></>;
}
export function OverviewAnalytics({data,updates}:{data:WorkspaceAnalytics;updates?:React.ReactNode}) {
  const issues=data.issues+data.flows.filter(f=>!f.issues&&f.state==="degraded").length;
  return <main className="content op-dashboard"><header className="op-title"><div><h1>Overview</h1>{updates}</div><Link href="/activity">{issues?issues+" active issues":"View activity"} →</Link></header>
    <Hero data={data}/><Volume flows={data.flows}/><section><header><h2>Workflows</h2><Link href="/workflows">View all →</Link></header>
      {data.flows.length?[...data.flows].sort((a,b)=>b.issues-a.issues||usage([b]).runs-usage([a]).runs).slice(0,5).map(f=><FlowRow key={f.id} flow={f} data={data}/>):<p>No workflows are published yet.</p>}</section>
    <section><header><h2>Impact to date</h2><Link href="/impact">Explore impact →</Link></header><dl className="op-kpis"><Kpi label="Time impact to date" {...timeLabel(data)}/><Kpi label="Verified value this month" value={valueLabel(data.amounts.filter(a=>a.month===data.month))}/></dl></section>
    <section><header><h2>Recent workflow activity</h2><Link href="/activity">Open activity →</Link></header>{data.flows.some(f=>f.reported)?
      [...data.flows].filter(f=>f.reported).sort((a,b)=>b.reported!.localeCompare(a.reported!)).slice(0,3).map(f=><p key={f.id}><time dateTime={f.reported!}>{new Date(f.reported!).toUTCString()}</time> · <Link href={"/workflows/"+f.id}>{f.name}</Link> reported telemetry</p>):<p>Awaiting the first execution report.</p>}</section>
    <nav className="op-links" aria-label="Client resources">{[["Decisions","/decisions"],["Files","/documents"],["Improvements","/improvements"],["Operations","/operations"]].map(([label,href])=><Link href={href} key={href}>{label} →</Link>)}</nav></main>;
}
