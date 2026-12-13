import {portfolioAnalytics} from "@/lib/data/workspace-analytics";
import {createClient} from "@/lib/supabase/server";
import {Destination} from "@/components/operating/internal";
export default async function Issues() {
  const [clients,db]=await Promise.all([portfolioAnalytics(),createClient()]);
  return <main className="content op-dashboard"><h1>Issues</h1>{await Promise.all(clients.map(async c=>{
    const issues=c.records.filter(r=>r.section==="action"&&["incident","source","signal","workflow_failure"].includes(r.kind));
    const exceptions=await db?.from("exceptions").select("id,title,status").eq("organization_id",c.id).in("status",["open","investigating","awaiting_client"]).order("created_at",{ascending:false}).limit(30).throwOnError();
    return <section key={c.id}><h2>{c.name}</h2>{issues.map(r=><article key={r.kind+r.record_id}><h3>{r.subject}</h3><p>{r.reason}</p><Destination c={c} href={r.href}>{r.title} →</Destination></article>)}
    {exceptions?.data?.map(e=><article key={e.id}><h3>{e.title}</h3><Destination c={c} href="/internal/exceptions">Review exception →</Destination></article>)}
    {!issues.length&&!exceptions?.data?.length&&<p>No active issues.</p>}</section>;
  }))}</main>;
}
