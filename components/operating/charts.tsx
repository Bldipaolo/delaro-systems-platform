"use client";
import Link from "next/link";
import {Reading} from "./reading";
import {Plot} from "./plot";
import {useState} from "react";
import {executionWindow,number,money,series,type Period,type Flow} from "@/lib/operating/analytics";

const date=(s:string)=>new Intl.DateTimeFormat("en-US",{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(s));
type PeriodDetail = {month:string|null; name:string; value:number; href?:string};
function previousMonth(month:string) {
  const d=new Date(month);
  return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-1,1)).toISOString().slice(0,10);
}
export function Trend({records,title,currency,detail}:{records:Period[];title:string;currency?:string;detail?:PeriodDetail[]}) {
  const [cumulative,setCumulative]=useState(true);
  const [chosen,setChosen]=useState<string|null>(null);
  const data=series(records);
  const openMonth=new Date().toISOString().slice(0,7)+"-01";
  const format=(n:number)=>currency?money(n,currency):number(n)+" h";
  const points=data.map((p,i)=>{
    const prior=data[i-1];
    const adjacent=prior && prior.month===previousMonth(p.month);
    const details=[(p.month===openMonth?"Month to date":"Period")+" · "+format(p.value),"Cumulative · "+format(p.cumulative)];
    if(adjacent){
      details.push("Prior month · "+format(prior.value));
      if(prior.value>0) details.push("Change · "+number(100*(p.value-prior.value)/prior.value)+"%");
    }
    return {date:p.month,value:cumulative?p.cumulative:p.value,details};
  });
  const latest=points.at(-1);
  return <section className="op-trend"><header><h3>{title}</h3><div className="op-toggle" aria-label={title+" period"}>
    {["Monthly","Cumulative"].map((v,i)=><button key={v} aria-pressed={cumulative===Boolean(i)} onClick={()=>setCumulative(Boolean(i))}>{v}</button>)}</div></header>
    {latest?<><strong><Reading value={format(latest.value)}/></strong><small>{cumulative?"Through ":"Period ending in "}{date(latest.date)}{latest.date===openMonth?" · partial month":""}</small>
      <Plot label={title} formatDate={date} format={format} points={points} pinned={chosen} onChoose={detail?setChosen:undefined}/>
      {detail && <div className="period-ledger"><label>Period breakdown <select aria-label={title+" period breakdown"} value={chosen??""} onChange={e=>setChosen(e.target.value||null)}>
        <option value="">Select month</option>{data.map(p=><option key={p.month} value={p.month}>{date(p.month)}</option>)}</select></label>
        {chosen && <ul>{detail.filter(r=>r.month===chosen).map((r,i)=><li key={i}>{r.href?<Link href={r.href}>{r.name} →</Link>:<span>{r.name}</span>}<strong>{format(r.value)}</strong></li>)}</ul>}
      </div>}</>:<p>Earlier verified periods are included in the total. No period closed in the last 12 months.</p>}</section>;
}
export function Volume({flows}:{flows:Flow[]}) {
  const [range,setRange]=useState(30);
  const [day,setDay]=useState<string|null>(null);
  const latest=flows.map(f=>f.reported).filter((s):s is string=>!!s).sort().at(-1);
  const age=latest?Date.now()-Date.parse(latest):Infinity;
  const {days,points,ranges}=executionWindow(flows,range,new Date().toISOString().slice(0,10));
  return <section className="op-volume"><header><h2>Execution volume</h2><div className="op-toggle">{ranges.map(n=><button key={n} aria-pressed={n===days} onClick={()=>{setRange(n);setDay(null)}}>{n} days</button>)}</div></header>
    {points.some(p=>p.runs)?<><div className="instrument-summary"><strong>{number(points.reduce((n,p)=>n+p.runs,0))}</strong><span>executions in {days} days</span></div>
      <Plot pinned={day} onChoose={setDay} fresh={age>=0 && age<3600000 && latest?.slice(0,10)===points.at(-1)?.day} label="Executions" format={number} points={points.map(p=>({date:p.day,value:p.runs,failure:p.failed,details:[p.runs+(p.runs===1?" execution":" executions"),p.ok+" successful · "+p.failed+" failed",p.ok+p.failed?number(100*p.ok/(p.ok+p.failed))+"% successful":"No completed executions"]}))}/>
      <div className="instrument-key"><span>Total executions</span><span>Failures</span><small>UTC · Today is partial</small></div>
      {day && <p><Link href={"/activity?day="+day+(flows.length===1?"&workflow="+encodeURIComponent(flows[0].id):"")+"#activity-workflow-title"}>Inspect executions for {day} →</Link></p>}
      <details><summary>Daily execution counts</summary>{points.filter(p=>p.runs).map(p=><p key={p.day}>{p.day} · {p.runs} executions · {p.ok} successful · {p.failed} failed</p>)}</details></>:<p>No executions reported in this period.</p>}</section>;
}
