"use client";
import {useId,useState} from "react";

export type Reading={date:string;value:number;failure?:number;details:string[]};
export function Plot({points,label,format}:{points:Reading[];label:string;format:(n:number)=>string}) {
  const [selected,setSelected]=useState<number|null>(null);
  const id=useId();
  if(!points.length) return <p className="op-empty">No measured periods available.</p>;
  const min=Math.min(0,...points.map(p=>p.value)), max=Math.max(0,...points.map(p=>p.value));
  const start=Date.parse(points[0].date), span=Date.parse(points.at(-1)!.date)-start;
  const x=(i:number)=>span?(Date.parse(points[i].date)-start)/span*1000:500;
  const y=(n:number)=>164-(n-min)/(max-min||1)*152;
  const path=points.map((p,i)=>(i?"L":"M")+x(i)+" "+y(p.value)).join(" ");
  const index=Math.min(selected??points.length-1,points.length-1), active=points[index];
  return <div className="instrument"><div className="instrument-axis" aria-hidden="true"><span>{format(max)}</span><span>{format(min)}</span></div>
    <div className="instrument-plot" role="slider" aria-label={label+" timeline. Use arrow keys to inspect readings."} tabIndex={0}
      aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={index+1} aria-valuetext={[active.date,...active.details].join(", ")}
      onFocus={()=>setSelected(index)} onBlur={()=>setSelected(null)} onPointerLeave={e=>{if(e.pointerType==="mouse")setSelected(null)}}
      onPointerMove={inspect} onPointerDown={inspect} onKeyDown={e=>{
        const next={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:points.length-1,Escape:null};
        if(e.key in next){e.preventDefault();const n=next[e.key as keyof typeof next];setSelected(n===null?null:Math.max(0,Math.min(points.length-1,n)))}
      }}>
      <svg viewBox="0 0 1000 176" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={id} x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="currentColor" stopOpacity=".25"/><stop offset="1" stopColor="currentColor" stopOpacity=".015"/></linearGradient></defs>
        {[12,50,88,126,164].map(v=><line className="instrument-grid" key={v} x2="1000" y1={v} y2={v}/>)}
        <path className="instrument-area" fill={'url(#'+id+')'} d={path+' L'+x(points.length-1)+' '+y(0)+' L'+x(0)+' '+y(0)+' Z'}/>
        <path className="instrument-line" pathLength="1" d={path}/>
        {points.map((p,i)=>p.failure?<line className="instrument-failure" key={p.date} x1={x(i)} x2={x(i)} y1={y(0)} y2={y(p.failure)}/>:null)}
        {selected!==null&&<line className="instrument-guide" x1={x(index)} x2={x(index)} y2="176"/>}
      </svg>
      {points.length<=12 && points.map((p,i)=><i aria-hidden="true" key={p.date} className="instrument-milestone" style={{left:x(i)/10+"%",top:y(p.value)/176*100+"%"}}/>)}
      <i className="instrument-point" style={{left:x(index)/10+"%",top:y(active.value)/176*100+"%"}}/>
      {selected!==null&&<div className="instrument-tip" style={{[x(index)>500?"right":"left"]:(x(index)>500?100-x(index)/10:x(index)/10)+"%"}}><strong>{active.date}</strong>{active.details.map(s=><span key={s}>{s}</span>)}</div>}
    </div><footer><time>{points[0].date}</time><time>{points.at(-1)!.date}</time></footer></div>;
  function inspect(e:React.PointerEvent<HTMLDivElement>){
    const r=e.currentTarget.getBoundingClientRect(),target=(e.clientX-r.left)/r.width*1000;
    setSelected(points.reduce((best,_,i)=>Math.abs(x(i)-target)<Math.abs(x(best)-target)?i:best,0));
  }
}
