import type {Report} from "@/lib/data/report-feed";
import {durationLabel,statusLabel} from "@/lib/workflow-observability/types";
import {Reading} from "./reading";
import {Spark,MeasureSpark} from "./spark";
import {connectionState} from "@/lib/workflow-observability/types";
import Link from "next/link";
import {monthlyChange,series,contribution,health,money,number,timeGroups,usage,valueGroups,valueLabel,type WorkspaceAnalytics,type Flow} from "@/lib/operating/analytics";
import {Trend,Volume} from "./charts";

export function Kpi({label,value,note,animate=true,children}:{label:string;value:string;note?:string;animate?:boolean;children?:React.ReactNode}) {
  return <div><dt>{label}</dt><dd data-pending={value==="Pending"}>{animate?<Reading value={value}/>:value}</dd>{note&&<small>{note}</small>}{children}</div>;
}
export function timeLabel(data:WorkspaceAnalytics,month?:string) {
  const groups=timeGroups(data).map(([name,rows])=>({name,rows:rows.filter(r=>!month||r.month===month)})).filter(g=>g.rows.length);
  if(!groups.length) return {value:"Pending",note:"Time savings awaiting evidence"};
  if(groups.length>1) return {value:`${groups.length} measures`,note:"See time by measure"};
  return {value:number(groups[0].rows.reduce((n,v)=>n+v.value,0))+" h",note:groups[0].name};
}
export function Hero({data}:{data:WorkspaceAnalytics}) {
  const month=usage(data.flows,data.month), time=timeLabel(data,data.month);
  const issues=data.issues+data.flows.filter(f=>!f.issues&&f.state==="degraded").length;
  const pending=!data.amounts.length;
  const group=valueGroups(data.amounts);
  const hours=timeGroups(data);
  const sequence=group.length===1?series(group[0].map(a=>({month:a.month,value:a.amount}))):[];
  return <div className="executive-band">
    <div className="value-lead" data-pending={pending}><h2>Verified value created</h2>
      <strong><Reading value={valueLabel(data.amounts)}/></strong>
      <p>{pending?"Awaiting a verified economic result.":"Cumulative across verified periods."}</p>
      {sequence.length>1 && <MeasureSpark values={sequence.map(p=>p.cumulative)} label="Verified periods · cumulative"/>}
      <Link href="/impact">Explore impact <span aria-hidden="true">↗</span></Link>
    </div>
    <dl className="op-kpis operating-state">
      <Kpi label="Live workflows" value={number(data.flows.filter(f=>["connected","degraded"].includes(connectionState(f.state,f.reported))).length)} note={data.flows.length+" monitored"}/>
      <Kpi label="Executions this month" value={number(month.runs)} note={month.reliability===null?"Awaiting completed runs":number(month.reliability)+"% successful"}><Spark flows={data.flows}/></Kpi>
      <Kpi label="Time impact this month" value={time.value} note={time.note}>{hours.length===1&&<MeasureSpark values={series(hours[0][1]).map(p=>p.value)} label="Monthly hours"/>}</Kpi>
      <Kpi label="Active issues" value={number(issues)} note="Current operating state"/>
    </dl></div>;
}
export function FlowRow({flow,data,internalOrg}:{flow:Flow;data:WorkspaceAnalytics;internalOrg?:string}) {
  const usageData=usage([flow]),amounts=data.amounts.filter(a=>a.workflow===flow.id);
  const time=timeLabel({...data,flows:[flow],time:data.time.filter(t=>t.workflow===flow.id),amounts});
  return <article className="op-flow"><div><small className="op-health" data-state={health(flow)}>{health(flow)}</small><h3><Link href={internalOrg?`/internal/workflows/${flow.id}?organizationId=${internalOrg}`:`/workflows/${flow.id}`}>{flow.name} →</Link></h3>
    {flow.purpose && <p>{flow.purpose}</p>}{flow.measure && <small className="row-measure">{flow.measure}</small>}{flow.reported && <small>Last report <time dateTime={flow.reported}>{reportDate(flow.reported)} UTC</time></small>}<Spark flows={[flow]}/></div><dl><Kpi animate={false} label="Executions" value={number(usageData.runs)}/><Kpi animate={false} label="Successful" value={usageData.reliability===null?"Pending":number(usageData.reliability)+"%"}/>
    <Kpi animate={false} label="Time impact" value={time.value} note={time.value!=="Pending"?time.note:undefined}/><Kpi animate={false} label="Verified value" value={valueLabel(amounts)}/></dl></article>;
}
export function ImpactFigures({data,example=false,internalOrg}:{data:WorkspaceAnalytics;example?:boolean;internalOrg?:string}) {
  const groups=valueGroups(data.amounts), times=timeGroups(data), time=timeLabel(data);
  function href(id:string|null) {
    if(!id || example || !data.flows.some(f=>f.id===id)) return undefined;
    return internalOrg?`/internal/workflows/${id}?organizationId=${internalOrg}`:`/workflows/${id}`;
  }
  const name=(id:string|null)=>data.flows.find(f=>f.id===id)?.name??"Unattributed value";
  return <><dl className="op-kpis"><Kpi label={example?"Example value to date":"Verified value to date"} value={valueLabel(data.amounts)}/><Kpi label={example?"Example value in June":"Verified value this month"} value={valueLabel(data.amounts.filter(a=>a.month===data.month))}/>
    <Kpi label="Time impact to date" value={time.value} note={time.note}/></dl>
    <section><h2>Value created over time</h2>{groups.length?groups.map(g=><Trend key={g[0].category+g[0].currency} title={(example?"Example · ":"")+g[0].category.replaceAll("_"," ")} currency={g[0].currency} detail={g.map(a=>({month:a.month,name:name(a.workflow),value:a.amount,href:href(a.workflow)}))} records={g.map(a=>({month:a.month,value:a.amount}))}/>):<p className="op-empty">Financial value is awaiting a verified realization period.</p>}</section>
    <section><h2>Time impact over time</h2>{times.length?times.map(([label,records])=><Trend key={label} title={(example?"Example · ":"")+label} records={records}/>):<p className="op-empty">A verified process baseline or documented labor or capacity measurement is needed to calculate hours saved.</p>}</section>
    <section><h2>{example?"Example workflow contribution":"Workflow contribution"}</h2>{groups.length?groups.map(g=>{
      const ranked=contribution(g);
      const comparison=data.month===new Date().toISOString().slice(0,7)+"-01"?"month to date vs prior month":"vs prior month";
      return <div key={g[0].category+g[0].currency}><h3>{g[0].category.replaceAll("_"," ")} · {g[0].currency}</h3>{ranked.length?ranked.map(r=>{
        const delta=monthlyChange(g.filter(a=>a.workflow===r.id).map(a=>({month:a.month,value:a.amount})),data.month);
        return <div className="op-rank" key={r.id}>{href(r.id)?<Link href={href(r.id)!}>{name(r.id)} ↗</Link>:<span>{name(r.id)}</span>}
          <strong>{money(r.value,g[0].currency)}</strong><small>{r.share===null?"":number(100*r.share)+"%"}</small>
          {delta!==null&&<small>{delta>0?"+":""}{number(delta)}% {comparison}</small>}
          <i style={{width:Math.min(100,Math.max(0,100*(r.share??0)))+"%"}}/></div>
      }):<p>Workflow attribution is incomplete for this category.</p>}</div>
    }):<p className="op-empty">Contributions appear when verified value can be attributed to a workflow.</p>}</section></>;
}
function reportDate(iso:string) {
  return new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"UTC"}).format(new Date(iso));
}

export function OverviewAnalytics({data,updates,reports=[]}:{data:WorkspaceAnalytics;updates?:React.ReactNode;reports?:Report[]}) {
  return <main className="content op-dashboard"><header className="op-title"><h1>Overview</h1>{updates}</header>
    <Hero data={data}/>
    <div className="telemetry-split"><Volume flows={data.flows}/>
      <aside className="report-rail"><header><h2>Latest reports</h2><Link href="/activity">Activity →</Link></header>
        {reports.length?<ol>{reports.map(r=><li key={r.id} data-status={r.status}><Link href={`/workflows/${r.workflowId}/executions/${r.id}`}>
          <time dateTime={r.date}>{reportDate(r.date)} UTC</time><strong>{r.name}</strong><span>{statusLabel(r.status)}{r.duration!=null?" · "+durationLabel(r.duration):""}</span>
        </Link></li>)}</ol>:<p>No execution reports in the last 30 days.</p>}
      </aside></div>
    <section><header><h2>Workflow health</h2><Link href="/workflows">View all →</Link></header>
      {data.flows.length?[...data.flows].sort((a,b)=>b.issues-a.issues||usage([b]).runs-usage([a]).runs).slice(0,5).map(f=><FlowRow key={f.id} flow={f} data={data}/>):<p>No workflows are published yet.</p>}</section>
    <nav className="op-links" aria-label="Client resources">{[["Decisions","/decisions"],["Files","/documents"],["Improvements","/improvements"],["Operations","/operations"]].map(([label,href])=><Link href={href} key={href}>{label} →</Link>)}</nav></main>;
}
