"use client";
import {useId,useState} from "react";

export type Reading={date:string;value:number;failure?:number;details:string[]};
export function Plot({points,label,format,formatDate=(date)=>date,onChoose,fresh=false,pinned}:{points:Reading[];label:string;format:(n:number)=>string;formatDate?:(date:string)=>string;onChoose?:(date:string)=>void;fresh?:boolean;pinned?:string|null}) {
  const [selected,setSelected]=useState<number|null>(null);
  const id=useId();
  if(!points.length) return <p className="op-empty">No measured periods available.</p>;
  const min=Math.min(0,...points.map(p=>p.value)), max=Math.max(0,...points.map(p=>p.value));
  const start=Date.parse(points[0].date), span=Date.parse(points.at(-1)!.date)-start;
  const x=(i:number)=>span?(Date.parse(points[i].date)-start)/span*1000:500;
  const y=(n:number)=>164-(n-min)/(max-min||1)*152;
  const path=points.map((p,i)=>(i?"L":"M")+x(i)+" "+y(p.value)).join(" ");
  const chosen=pinned?points.findIndex(point=>point.date===pinned):-1;
  const index=Math.min(selected??(chosen>=0?chosen:points.length-1),points.length-1), active=points[index];
  return <div className="instrument"><div className="instrument-axis" aria-hidden="true"><span>{format(max)}</span><span>{format(min)}</span></div>
    <div className="instrument-plot" role="slider" aria-label={label+" timeline. Use arrow keys to inspect readings."+(onChoose?" Press Enter for details.":"")} tabIndex={0}
      aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={index+1} aria-valuetext={[formatDate(active.date),...active.details].join(", ")}
      onFocus={()=>setSelected(index)} onBlur={()=>setSelected(null)} onPointerLeave={e=>{if(e.pointerType==="mouse")setSelected(null)}}
      onClick={e=>onChoose?.(points[nearest(e)].date)} onPointerMove={inspect} onPointerDown={inspect} onKeyDown={e=>{
        if(e.key==="Enter" && onChoose){e.preventDefault();onChoose(active.date);return;}
        const next={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:points.length-1,Escape:null};
        if(e.key in next){e.preventDefault();const n=next[e.key as keyof typeof next];setSelected(n===null?null:Math.max(0,Math.min(points.length-1,n)))}
      }}>
      <svg viewBox="0 0 1000 176" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={id} x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="currentColor" stopOpacity=".25"/><stop offset="1" stopColor="currentColor" stopOpacity=".015"/></linearGradient></defs>
        {[12,88,164].map(v=><line className="instrument-grid" key={v} x2="1000" y1={v} y2={v}/>)}
        <path className="instrument-area" fill={'url(#'+id+')'} d={path+' L'+x(points.length-1)+' '+y(0)+' L'+x(0)+' '+y(0)+' Z'}/>
        <path className="instrument-line" pathLength="1" d={path}/>
        {points.map((p,i)=>p.failure?<line className="instrument-failure" key={p.date} x1={x(i)} x2={x(i)} y1={y(0)} y2={y(p.failure)}/>:null)}
        {selected!==null&&<line className="instrument-guide" x1={x(index)} x2={x(index)} y2="176"/>}
      </svg>
      {points.length<=12 && points.map((p,i)=><i aria-hidden="true" key={p.date} className="instrument-milestone" style={{left:x(i)/10+"%",top:y(p.value)/176*100+"%"}}/>)}
      <i className="instrument-point" data-fresh={fresh && index===points.length-1} style={{left:x(index)/10+"%",top:y(active.value)/176*100+"%"}}/>
    </div><footer><time dateTime={points[0].date}>{formatDate(points[0].date)}</time>{points.length>1&&<time dateTime={points.at(-1)!.date}>{formatDate(points.at(-1)!.date)}</time>}</footer>
    {(selected!==null||chosen>=0)&&<div className="instrument-tip" data-pinned={selected===null} style={{[x(index)>500?"right":"left"]:(x(index)>500?100-x(index)/10:x(index)/10)+"%"}}><strong>{formatDate(active.date)}</strong>{active.details.map(s=><span key={s}>{s}</span>)}</div>}
    </div>;
  function nearest(e:React.MouseEvent<HTMLDivElement>){
    const r=e.currentTarget.getBoundingClientRect(),target=(e.clientX-r.left)/r.width*1000;
    return points.reduce((best,_,i)=>Math.abs(x(i)-target)<Math.abs(x(best)-target)?i:best,0);
  }
  function inspect(e:React.PointerEvent<HTMLDivElement>){setSelected(nearest(e))}
}
