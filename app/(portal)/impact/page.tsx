import Link from "next/link";
import { redirect } from "next/navigation";
import { ImpactFigures } from "@/components/operating/workspace";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { illustrativeImpact } from "@/lib/operating/illustrative-impact";

export default async function ImpactPage({searchParams}: {searchParams: Promise<{id?:string; view?:string}>}) {
  const {id, view} = await searchParams;
  if (id) redirect("/impact/records?id=" + encodeURIComponent(id));
  const example = view === "example";
  return <main className="content op-dashboard op-impact">
    <header><h1>{example ? "Example impact" : "Impact"}</h1>
      <Link href={example ? "/impact" : "/impact?view=example"}>{example ? "Back to workspace results" : "Preview with example data"} →</Link>
    </header>
    {example && <p className="impact-example-note"><strong>Illustrative data · January–June 2026</strong><br/>
      Three fictional workflows show how labor hours translate into financial impact at an assumed $50 per hour.</p>}
    <ImpactFigures data={example ? illustrativeImpact : await clientAnalytics()} example={example}/>
    {!example && <nav className="op-links"><Link href="/impact/records">Operational measures, estimates and supporting evidence →</Link></nav>}
  </main>;
}
