"use client";
import {useEffect,useRef} from "react";

export function Reading({value}:{value:string}){
  const el=useRef<HTMLSpanElement>(null),previous=useRef<string|null>(null);
  useEffect(()=>{
    const target=el.current, before=previous.current;
    previous.current=value;
    if(!target||before===value||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const pattern=/^([^\d-]*)(-?[\d,]+(?:\.\d+)?)(%| h)?$/;
    const end=value.match(pattern),start=before?.match(pattern);
    if(!end||(before&&(!start||start[1]!==end[1]||start[3]!==end[3])))return;
    const from=start?Number(start[2].replaceAll(",","")):0,to=Number(end[2].replaceAll(",",""));
    const decimals=end[2].split(".")[1]?.length??0, fmt=new Intl.NumberFormat("en-US",{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
    const began=performance.now();let frame=0;
    function draw(now:number){
      const t=Math.max(0,Math.min(1,(now-began)/460));
      target!.textContent=t===1?value:end![1]+fmt.format(from+(to-from)*(1-(1-t)**3))+(end![3]??"");
      if(t<1)frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(frame);target.textContent=value};
  },[value]);
  return <><span className="sr-only">{value}</span><span aria-hidden="true" ref={el}>{value}</span></>;
}
