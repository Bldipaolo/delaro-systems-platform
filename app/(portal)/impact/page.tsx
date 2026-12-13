import Link from "next/link";
import {redirect} from "next/navigation";
import {clientAnalytics} from "@/lib/data/workspace-analytics";
import {ImpactFigures} from "@/components/operating/workspace";
export default async function ImpactPage({searchParams}:{searchParams:Promise<{id?:string}>}) {
  const {id}=await searchParams;
  if(id) redirect("/impact/records?id="+encodeURIComponent(id));
  return <main className="content op-dashboard op-impact"><h1>Impact</h1><ImpactFigures data={await clientAnalytics()}/>
    <nav className="op-links"><Link href="/impact/records">Operational measures, estimates and supporting evidence →</Link></nav></main>;
}
