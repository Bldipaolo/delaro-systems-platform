"use client";
import {Plot} from "./plot";
import {useState} from "react";
import {executionWindow,number,money,series,type Period,type Flow} from "@/lib/operating/analytics";

const date=(s:string)=>new Intl.DateTimeFormat("en-US",{month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(s));
export function Trend({records,title,currency}:{records:Period[];title:string;currency?:string}) {
  const [cumulative,setCumulative]=useState(true);
  const data=series(records);
  const format=(n:number)=>currency?money(n,currency):number(n)+" h";
  const latest=data.at(-1), prior=data.at(-2);
  const consecutive=latest && prior && new Date(Date.UTC(new Date(prior.month).getUTCFullYear(),new Date(prior.month).getUTCMonth()+1,1)).toISOString().slice(0,10)===latest.month;
  const values=data.map(p=>cumulative?p.cumulative:p.value);
  return <section className="op-trend"><header><h3>{title}</h3><div className="op-toggle" aria-label={title+" period"}>
    {["Monthly","Cumulative"].map((v,i)=><button key={v} aria-pressed={cumulative===Boolean(i)} onClick={()=>setCumulative(Boolean(i))}>{v}</button>)}</div></header>
    {data.length?<><strong>{format(values.at(-1)!)}</strong><small>Through {date(data.at(-1)!.month)}</small>
      {!cumulative && consecutive && <p>Change from prior month: {format(latest.value-prior.value)}</p>}
      <Plot key={String(cumulative)} label={title} format={format} points={data.map((p,i)=>({date:p.month,value:values[i],details:["Period: "+format(p.value),"Cumulative: "+format(p.cumulative)]}))}/></>:<p>Earlier verified periods are included in the total. No period closed in the last 12 months.</p>}</section>;
}
export function Volume({flows}:{flows:Flow[]}) {
  const [range,setRange]=useState(30);
  const {days,points,ranges}=executionWindow(flows,range,new Date().toISOString().slice(0,10));
  return <section className="op-volume"><header><h2>Execution volume</h2><div className="op-toggle">{ranges.map(n=><button key={n} aria-pressed={n===days} onClick={()=>setRange(n)}>{n} days</button>)}</div></header>
    {points.some(p=>p.runs)?<><div className="instrument-summary"><strong>{number(points.reduce((n,p)=>n+p.runs,0))}</strong><span>executions in {days} days</span></div>
      <Plot key={days} label="Executions" format={number} points={points.map(p=>({date:p.day,value:p.runs,failure:p.failed,details:[p.runs+(p.runs===1?" execution":" executions"),p.ok+" successful · "+p.failed+" failed",p.ok+p.failed?number(100*p.ok/(p.ok+p.failed))+"% successful":"No completed executions"]}))}/>
      <div className="instrument-key"><span>Total executions</span><span>Failures</span><small>UTC</small></div>
      <details><summary>Daily execution counts</summary>{points.filter(p=>p.runs).map(p=><p key={p.day}>{p.day} · {p.runs} executions · {p.ok} successful · {p.failed} failed</p>)}</details></>:<p>No executions reported in this period.</p>}</section>;
}
