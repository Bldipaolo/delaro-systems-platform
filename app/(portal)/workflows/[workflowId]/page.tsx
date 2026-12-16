import {clientAnalytics} from "@/lib/data/workspace-analytics";
import {periodDays,todayUTC} from "@/lib/operating/dashboard";
import {getCurrentUserContext} from "@/lib/auth/context";
import {canViewInternalWorkspace} from "@/lib/auth/permissions";
import {getClientOperationalSignals} from "@/lib/data/operational-intelligence";
import {publishedActionSignal,isFailureSignal} from "@/lib/workflow-observability/analytics";
import { notFound } from "next/navigation";
import { WorkflowDetail } from "@/components/workflows/workflow-views";
import { getClientWorkflow } from "@/lib/data/workflow-observability";
import { isSupabaseConfigured } from "@/lib/auth/context";
import { getClientEconomicImpact } from "@/lib/data/economic-impact";
import { getClientIncidents } from "@/lib/data/incidents";

export default async function WorkflowPage({ params, searchParams }: { params: Promise<{ workflowId: string }>; searchParams: Promise<{ page?: string; range?:string;tab?:string }> }) {
  const query=await searchParams;
  const page = Number.parseInt((await searchParams).page ?? "1", 10);
  const workflowId = (await params).workflowId;
  const [workflow, economic, incidents, signals, data, ctx] = await Promise.all([
    getClientWorkflow(workflowId, Number.isFinite(page) ? page : 1),
    getClientEconomicImpact(),
    getClientIncidents({workflowId}),
    getClientOperationalSignals({workflowId}), clientAnalytics(),getCurrentUserContext(),
  ]);
  if (!workflow) notFound();
  const active = signals.filter(s=>s.workflowId===workflowId && publishedActionSignal(s));
  const flows=data.flows.filter(f=>f.id===workflowId);
  const scope={...data,flows,time:data.time.filter(t=>t.workflow===workflowId),amounts:data.amounts.filter(a=>a.workflow===workflowId)};
  return <WorkflowDetail scope={scope} range={periodDays(query.range)} end={todayUTC()} tab={query.tab} canConfigure={Boolean(ctx&&canViewInternalWorkspace(ctx.role))} activeSignal={active.length>0} failureSignal={active.some(isFailureSignal)} workflow={workflow} production={isSupabaseConfigured()} valueModels={economic.models.filter((model) => model.valid && model.workflowIds?.includes(workflowId))} incidents={incidents}/>;
}
