import Link from "next/link";
import { notFound } from "next/navigation";
import { ImpactWorkspace } from "@/components/impact/impact-workspace";
import { getClientImpact } from "@/lib/data/impact";
import { getClientEconomicImpact } from "@/lib/data/economic-impact";
import { clientAnalytics } from "@/lib/data/workspace-analytics";

export default async function ImpactPage({ searchParams }: { searchParams: Promise<{ id?: string; workflow?: string }> }) {
  const {id, workflow} = await searchParams;
  const selected = workflow ? (await clientAnalytics()).flows.find(f => f.id === workflow) : undefined;
  if (workflow && !selected) notFound();
  const [metrics, economic] = await Promise.all([
    getClientImpact(selected?.id), getClientEconomicImpact(selected?.id),
  ]);
  if (selected && id && !metrics.some(m => m.id === id)) notFound();
  const initialId = metrics.some(m => m.id === id) ? id : metrics[0]?.id;
  if (selected && !metrics.length && !economic.models.length) {
    return <main className="dash">
      <section className="panel">
        <h1>{selected.name}</h1>
        <p>No verified measurements or financial models have been published for this workflow.</p>
        <Link href={"/workflows/" + selected.id + "?tab=evidence"}>View workflow evidence →</Link>
      </section>
    </main>;
  }
  return <ImpactWorkspace key={selected?.id ?? "all"} workflowName={selected?.name} metrics={metrics}
    initialId={initialId} valueModels={economic.models} economicSummary={economic.summary}/>;
}
