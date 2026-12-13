import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {createClient} from "@/lib/supabase/server";
import {Destination} from "@/components/operating/internal";
export default async function Issues() {
  const [clients,db]=await Promise.all([portfolioAnalytics(),createClient()]);
  return <main className="content op-dashboard op-issues"><h1>Issues</h1>{await Promise.all(clients.map(async c=>{
    const issues=c.records.filter(r=>r.section==="action"&&["incident","source","signal","workflow_failure"].includes(r.kind));
    const exceptions=await db?.from("exceptions").select("id,title,status,created_at").eq("organization_id",c.id).in("status",["open","investigating","awaiting_client"]).order("created_at",{ascending:false}).limit(30).throwOnError();
    const records=[
      ...issues.map(r=>({id:r.kind+r.record_id,subject:r.subject,detail:r.reason,action:r.title,href:r.href,date:r.changed_at,priority:r.severity==="critical"?"Critical":r.severity==="high"?"High":"Normal"})),
      ...(exceptions?.data??[]).map(e=>({id:e.id,subject:e.title,detail:e.status.replaceAll("_"," "),action:"Review exception",href:"/internal/exceptions",date:e.created_at,priority:"Unclassified"}))
    ];
    return <section key={c.id}><h2>{c.name}</h2>{["Critical","High","Normal","Unclassified"].map(priority=>{
      const group=records.filter(r=>r.priority===priority);
      return group.length>0 && <section key={priority} data-priority={priority}><h3>{priority}</h3>{group.map(r=><article key={r.id}><strong>{r.subject}</strong><p>{r.detail}</p>
        {r.date && <small>Updated <time dateTime={r.date}>{new Date(r.date).toISOString().slice(0,10)}</time> · </small>}<Destination c={c} href={r.href}>{r.action} →</Destination></article>)}</section>;
    })}
    {!issues.length&&!exceptions?.data?.length&&<p>No active issues.</p>}</section>;
  }))}</main>;
}
