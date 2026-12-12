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
  const [workflow, economic, incidents, signals] = await Promise.all([
    getClientWorkflow(workflowId, Number.isFinite(page) ? page : 1),
    getClientEconomicImpact(),
    getClientIncidents({workflowId}),
    getClientOperationalSignals({workflowId}),
  ]);
  if (!workflow) notFound();
  const active = signals.filter(s=>s.workflowId===workflowId && publishedActionSignal(s));
  return <WorkflowDetail activeSignal={active.length>0} failureSignal={active.some(isFailureSignal)} workflow={workflow} production={isSupabaseConfigured()} valueModels={economic.models.filter((model) => model.valid && model.workflowIds?.includes(workflowId))} incidents={incidents}/>;
}
