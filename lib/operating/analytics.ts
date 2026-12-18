import {connectionState} from "../workflow-observability/types.ts";

export type Day = {day:string|null; runs:number; ok:number; failed:number};
export type Flow = {hasValueDraft?:boolean;estimate?:import("./workflow-value.ts").Estimate;id:string;name:string;purpose:string|null;measure?:string|null;state:string;reported:string|null;issues:number;days:Day[]};
export type Amount = {workflow:string|null;category:string;currency:string;month:string|null;amount:number;hours:number|null};
export type TimeRecord = {workflow:string;month:string|null;hours:number;samples:number};
export type WorkspaceAnalytics = {flows:Flow[];amounts:Amount[];time:TimeRecord[];month:string;issues:number};
export type Period = {month:string|null; value:number};
export function reportDay(input:unknown) {
  if(typeof input!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return undefined;
  const stamp=Date.parse(input);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0,10)===input ? input : undefined;
}
export function usage(flows:Flow[], since?:string) {
  let runs=0, ok=0, failed=0;
  for(const f of flows) for(const d of f.days) {
    if(since && (!d.day || d.day<since)) continue;
    runs+=d.runs; ok+=d.ok; failed+=d.failed;
  }
  return {runs,ok,failed,reliability:ok+failed?100*ok/(ok+failed):null};
}
export function health(f:Flow) {
  if(f.issues || f.state==="degraded") return "Needs attention";
  const state=connectionState(f.state,f.reported);
  return state==="connected"?"Healthy":state==="stale"?"Reporting stale":state==="disabled"?"Disabled":"Awaiting connection";
}
export function series(records:Period[]) {
  const buckets=new Map<string,number>();
  let cumulative=0;
  for(const r of records) {
    if(r.month===null) cumulative+=r.value;
    else buckets.set(r.month,(buckets.get(r.month)??0)+r.value);
  }
  return [...buckets.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([month,value])=>({month,value,cumulative:cumulative+=value}));
}
export function valueGroups(amounts:Amount[]) {
  const groups=new Map<string,Amount[]>();
  for(const a of amounts) {
    const key=a.category+"|"+a.currency;
    const rows=groups.get(key)??[];
    rows.push(a); groups.set(key,rows);
  }
  return [...groups.values()];
}
export function contribution(group:Amount[]) {
  if(!group.length || valueGroups(group).length!==1 || group.some(v=>!v.workflow)) return [];
  const totals=new Map<string,number>();
  for(const v of group) totals.set(v.workflow!,(totals.get(v.workflow!)??0)+v.amount);
  const sum=group.reduce((n,v)=>n+v.amount,0);
  return [...totals].sort((a,b)=>b[1]-a[1]).map(([id,value])=>({id,value,share:sum>0?value/sum:null}));
}
export function timeGroups(data:WorkspaceAnalytics) {
  const groups=new Map<string,Period[]>();
  function append(label:string,month:string|null,value:number) {
    const values=groups.get(label)??[];values.push({month,value});groups.set(label,values);
  }
  for(const r of data.time) {
    const flow=data.flows.find(f=>f.id===r.workflow);
    if(flow) append((data.flows.some(f=>f.id!==flow.id && f.name===flow.name)?flow.name+" ("+flow.id+")":flow.name)+" · Process hours reduced",r.month,r.hours);
  }
  for(const g of valueGroups(data.amounts)) for(const a of g) if(a.hours!==null) {
    append((a.category==="labor_savings"?"Labor hours released":"Capacity hours released")+" · "+a.currency,a.month,a.hours);
  }
  return [...groups.entries()];
}
export const number=(n:number)=>n.toLocaleString("en-US",{maximumFractionDigits:2});
export const money=(n:number,currency:string)=>new Intl.NumberFormat("en-US",{style:"currency",currency,currencyDisplay:"code",maximumFractionDigits:2}).format(n);
export function valueLabel(rows:Amount[]) {
  const groups=valueGroups(rows);
  if(!groups.length) return "Pending";
  if(groups.length>1) return `${groups.length} value categories / currencies`;
  return money(rows.reduce((n,v)=>n+v.amount,0),rows[0].currency);
}

export function executionWindow(flows:Flow[],range:number,today:string,exact=false) {
  const byDate=new Map<string,{ok:number;failed:number;runs:number}>();
  for(const f of flows) for(const d of f.days) if(d.day) {
    const entry=byDate.get(d.day)??{ok:0,failed:0,runs:0};
    entry.ok+=d.ok;entry.failed+=d.failed;entry.runs+=d.runs;byDate.set(d.day,entry);
  }
  const dayAt=(n:number)=>new Date(Date.parse(today)-n*86400000).toISOString().slice(0,10);
  const oldest=[...byDate.keys()].sort()[0];
  const ranges=[7,30,90].filter((n,i)=>i===0 || oldest && oldest<dayAt(i===1?6:29));
  const days=(exact&&[7,30,90].includes(range))||ranges.includes(range)?range:ranges.at(-1)!;
  const points=Array.from({length:days},(_,i)=>{const day=dayAt(days-1-i);return {day,...(byDate.get(day)??{ok:0,failed:0,runs:0})}});
  return {days,points,ranges};
}

/** Compare only adjacent months with recorded values. Missing evidence is not zero. */
export function monthlyChange(records:Period[],month:string) {
  const date=new Date(month);
  const previous=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()-1,1)).toISOString().slice(0,10);
  const periods=series(records);
  const current=periods.find(p=>p.month===month);
  const prior=periods.find(p=>p.month===previous);
  if(!current || !prior || prior.value<=0) return null;
  return 100*(current.value-prior.value)/prior.value;
}
