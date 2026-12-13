import {clientAnalytics} from "@/lib/data/workspace-analytics";
import {Trend,Volume} from "@/components/operating/charts";
import {Kpi,timeLabel} from "@/components/operating/workspace";
import {number,usage,valueLabel,timeGroups,valueGroups} from "@/lib/operating/analytics";
import {getClientOperationalSignals} from "@/lib/data/operational-intelligence";
import {publishedActionSignal,isFailureSignal} from "@/lib/workflow-observability/analytics";
import { notFound } from "next/navigation";
import { WorkflowDetail } from "@/components/workflows/workflow-views";
import { getClientWorkflow } from "@/lib/data/workflow-observability";
import { isSupabaseConfigured } from "@/lib/auth/context";
import { getClientEconomicImpact } from "@/lib/data/economic-impact";
import { getClientIncidents } from "@/lib/data/incidents";

export default async function WorkflowPage({ params, searchParams }: { params: Promise<{ workflowId: string }>; searchParams: Promise<{ page?: string }> }) {
  const page = Number.parseInt((await searchParams).page ?? "1", 10);
  const workflowId = (await params).workflowId;
  const [workflow, economic, incidents, signals, data] = await Promise.all([
    getClientWorkflow(workflowId, Number.isFinite(page) ? page : 1),
    getClientEconomicImpact(),
    getClientIncidents({workflowId}),
    getClientOperationalSignals({workflowId}), clientAnalytics(),
  ]);
  if (!workflow) notFound();
  const active = signals.filter(s=>s.workflowId===workflowId && publishedActionSignal(s));
  const flows=data.flows.filter(f=>f.id===workflowId);
  const scope={...data,flows,time:data.time.filter(t=>t.workflow===workflowId),amounts:data.amounts.filter(a=>a.workflow===workflowId)};
  const counts=usage(flows), time=timeLabel(scope);
  const performance=flows.length ? <div className="op-dashboard"><dl className="op-kpis">
    <Kpi label="Executions to date" value={number(counts.runs)}/><Kpi label="Successful" value={counts.reliability===null?"Pending":number(counts.reliability)+"%"}/>
    <Kpi label="Time impact to date" value={time.value} note={time.note}/><Kpi label="Verified value to date" value={valueLabel(scope.amounts)}/>
  </dl><Volume flows={flows}/>{timeGroups(scope).map(([title,records])=><Trend key={title} title={title} records={records}/>)}{valueGroups(scope.amounts).map(g=><Trend key={g[0].category+g[0].currency} title={g[0].category.replaceAll("_"," ")} currency={g[0].currency} records={g.map(r=>({month:r.month,value:r.amount}))}/>)}</div> : undefined;
  return <WorkflowDetail performance={performance} activeSignal={active.length>0} failureSignal={active.some(isFailureSignal)} workflow={workflow} production={isSupabaseConfigured()} valueModels={economic.models.filter((model) => model.valid && model.workflowIds?.includes(workflowId))} incidents={incidents}/>;
}
