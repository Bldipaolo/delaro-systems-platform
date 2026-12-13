import type {Flow} from "@/lib/operating/analytics";

export function Spark({flows}:{flows:Flow[]}) {
  const days=new Map<string,number>();
  for (const flow of flows) for(const d of flow.days) if(d.day)days.set(d.day,(days.get(d.day)??0)+d.runs);
  if(!days.size)return null;
  const today=Date.parse(new Date().toISOString().slice(0,10));
  const values=Array.from({length:14},(_,i)=>days.get(new Date(today-(13-i)*86400000).toISOString().slice(0,10))??0);
  if(!values.some(Boolean))return null;
  const peak=Math.max(...values);
  return <figure className="op-spark"><svg viewBox="0 0 104 24" role="img" aria-label={values.join(", ")+" daily executions, oldest first"}><title>{values.join(" · ")} daily executions, oldest first</title><path pathLength="1" d={values.map((n,i)=>(i?"L":"M")+(i*7.8+1)+" "+(23-21*n/peak)).join(" ")}/></svg><figcaption>14-day volume</figcaption></figure>;
}
