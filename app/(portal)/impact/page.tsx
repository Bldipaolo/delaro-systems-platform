import { workflowScope } from "@/lib/operating/workflow-scope";
import { PageHeader, PeriodSelector } from "@/components/operating/ui";
import { byMonth } from "@/lib/operating/dashboard";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { ImpactFigures } from "@/components/operating/impact";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { illustrativeImpact } from "@/lib/operating/illustrative-impact";

export default async function ImpactPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; workflow?: string; view?: string; months?: string }>;
}) {
  const { id, view, months, workflow } = await searchParams;
  const example = !workflow && view === "example";
  const workspace = example ? illustrativeImpact : await clientAnalytics();
  const data = workflow ? workflowScope(workspace, [workflow]) : workspace;
  if (workflow && !data.flows.length) notFound();
  const records = workflow ? "/impact/records?workflow=" + encodeURIComponent(workflow) : "/impact/records";
  if (id) redirect(records + (workflow ? "&" : "?") + "id=" + encodeURIComponent(id));
  const count = months === "3" || months === "6" || months === "12" ? Number(months) : 0;
  return (
    <main className="dash">
      <PageHeader
        title={example ? "Example impact" : "Impact"}
        description={data.flows.some(f=>f.estimate?.automatic)?"Workflow value updates automatically as qualifying work is recorded.":"Measured operational and financial results from Delaro systems."}
      >
        <PeriodSelector monthly range={count} end={data.month} params={{ view: example ? view : undefined, workflow }} />
      </PageHeader>
      {example && (
        <p className="impact-example-note">
          <strong>Illustrative data · January–June 2026</strong>
          <br />
          Three fictional workflows show how labor hours translate into financial impact at an assumed $50 per
          hour.
        </p>
      )}
      {!example && workspace.flows.length > 0 && (
        <nav className="dash-tabs" aria-label="Impact by workflow">
          {[{id:"",name:"All workflows"}, ...workspace.flows].map(f =>
            <Link key={f.id} aria-current={(workflow ?? "") === f.id ? "true" : undefined}
              href={{pathname:"/impact",query:{months:count,workflow:f.id || undefined}}}>{f.name}</Link>
          )}
        </nav>
      )}
      {workflow && !data.flows[0].estimate && !data.amounts.length && !data.time.length
        ? <section className="panel"><h2>{data.flows[0].name}</h2>
            <p>No time or financial value has been published for this workflow.</p>
            <Link href={"/workflows/" + workflow}>View workflow performance →</Link>
          </section>
        : <ImpactFigures records={records} key={(workflow ?? "all") + count} data={byMonth(data, count)} months={count} source={data} example={example} />}
      <nav className="op-links">
        {!example && (
          <Link href={records}>Operational measures, estimates and supporting evidence →</Link>
        )}
        {!workflow && <Link href={example ? "/impact" : "/impact?view=example"}>
          {example ? "Back to workspace results" : "Preview with example data"} →
        </Link>}
      </nav>
    </main>
  );
}
