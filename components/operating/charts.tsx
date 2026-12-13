"use client";
import {useState} from "react";
import {number,money,series,type Period,type Flow} from "@/lib/operating/analytics";

const date=(s:string)=>new Intl.DateTimeFormat("en-US",{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(s));
export function Trend({records,title,currency}:{records:Period[];title:string;currency?:string}) {
  const [cumulative,setCumulative]=useState(true);
  const data=series(records);
  const format=(n:number)=>currency?money(n,currency):number(n)+" h";
  const values=data.map(p=>cumulative?p.cumulative:p.value);
  const max=Math.max(1,...values.map(Math.abs));
  return <section className="op-trend"><header><h3>{title}</h3><div className="op-toggle" aria-label={title+" period"}>
    {["Monthly","Cumulative"].map((v,i)=><button key={v} aria-pressed={cumulative===Boolean(i)} onClick={()=>setCumulative(Boolean(i))}>{v}</button>)}</div></header>
    {data.length?<><strong>{format(values.at(-1)!)}</strong><small>Through {date(data.at(-1)!.month)}</small>
      <div className="op-bars">{data.map((p,i)=><div key={p.month} className="op-col" title={date(p.month)+" · "+format(values[i])} tabIndex={0} aria-label={date(p.month)+" · "+format(values[i])}>
        <i style={{height:Math.max(2,Math.abs(values[i])/max*100)+"%"}} className={values[i]<0?"negative":""}/><span>{format(values[i])}</span></div>)}</div>
      <footer><small>{date(data[0].month)}</small><small>{date(data.at(-1)!.month)}</small></footer></>:<p>Earlier verified periods are included in the total. No period closed in the last 12 months.</p>}</section>;
}
export function Volume({flows}:{flows:Flow[]}) {
  const [range,setRange]=useState(30);
  const byDate=new Map<string,{ok:number;failed:number;runs:number}>();
  for(const f of flows) for(const d of f.days) if(d.day) {
    const entry=byDate.get(d.day)??{ok:0,failed:0,runs:0};
    entry.ok+=d.ok;entry.failed+=d.failed;entry.runs+=d.runs;byDate.set(d.day,entry);
  }
  const today=new Date().toISOString().slice(0,10);
  const dayAt=(n:number)=>new Date(Date.parse(today)-n*86400000).toISOString().slice(0,10);
  const oldest=[...byDate.keys()].sort()[0];
  const ranges=[7,30,90].filter((n,i)=>i===0 || oldest && oldest<dayAt(i===1?6:29));
  const days=ranges.includes(range)?range:ranges.at(-1)!;
  const points=Array.from({length:days},(_,i)=>{const day=dayAt(days-1-i);return {day,...(byDate.get(day)??{ok:0,failed:0,runs:0})}});
  const max=Math.max(1,...points.map(p=>p.runs));
  return <section className="op-volume"><header><h2>Execution volume</h2><div className="op-toggle">{ranges.map(n=><button key={n} aria-pressed={n===days} onClick={()=>setRange(n)}>{n} days</button>)}</div></header>
    {points.some(p=>p.runs)?<><div className="op-bars">{points.map(p=><div key={p.day} className="op-col" title={p.day+" · "+p.runs+" runs, "+p.failed+" failed"} aria-label={p.day+" · "+p.runs+" runs, "+p.failed+" failed"}>
      <i style={{height:(100*p.runs/max)+"%"}}><b style={{height:(p.runs?100*p.failed/p.runs:0)+"%"}}/></i></div>)}</div><footer><small>{points[0].day}</small><small>{today} · UTC</small></footer>
      <details><summary>Daily execution counts</summary>{points.filter(p=>p.runs).map(p=><p key={p.day}>{p.day} · {p.runs} executions · {p.ok} successful · {p.failed} failed</p>)}</details></>:<p>No executions reported in this period.</p>}</section>;
}
