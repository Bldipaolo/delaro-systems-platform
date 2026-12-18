import { openClientRecord } from "@/app/(delaro)/portfolio/actions";
import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import {ValueEditor} from "@/components/workflows/value-editor";
import {unresolvedFailure} from "@/lib/workflow-observability/analytics";
import Link from "next/link";
import {notFound} from "next/navigation";
import {internalWorkflowStory} from "@/lib/data/workflow-story";
import {workflowComparison} from "@/lib/measurement/workflow-story";
import {TimeSeriesChart} from "@/components/analytics/time-series-chart";
import {formatUnitValue,formatDate,formatCurrency} from "@/lib/analytics/format";
import {connectionState} from "@/lib/workflow-observability/types";
import {operationStatus} from "@/lib/measurement/operation-status";

export default async function WorkflowStoryPage({params,searchParams}:{params:Promise<{workflowId:string}>;searchParams:Promise<{organizationId?:string}>}) {
  const story=await internalWorkflowStory((await params).workflowId,(await searchParams).organizationId);
  if (!story) notFound();
  const {workflow:w,measure:m,implementation,issues,signals,investigations}=story;
  const last=[w.last_successful_execution_at,w.last_failure_at].filter(Boolean).sort().at(-1);
  const failure=Boolean(unresolvedFailure({lastSuccessAt:w.last_successful_execution_at,lastFailureAt:w.last_failure_at,executions:[],lastExecutionStatus:null}));
  const connection=connectionState(w.monitoring_status,last ?? null);
  const status=operationStatus({connection,incident:issues.length>0,signal:signals.length>0,failed:failure,successful:!!last&&!failure});
  const deployed=implementation?.actual_deployment_date ?? null;
  const comparison=m?.baseline ? workflowComparison(m.samples,m.baseline,m.improvement_direction,deployed) : null;
  const action=issues[0]?.title ?? signals[0]?.title ?? (failure ? "Review the latest failed execution" : investigations.length ? "Review the open process investigation" : m && !m.baseline ? m.n>=m.floor ? "Review baseline evidence" : "Collect representative measurements" : implementation && !deployed ? "Continue implementation" : "Continue monitoring");
  return <main className="content workflows-page"><Link href={"/internal/workflows?organizationId=" + story.org + "&workflow=" + w.id}>← Workflow settings</Link>
    <header className="workflow-page-header"><div><p className="eyebrow">Internal workflow detail</p><h1>{w.workflow_name}</h1>{w.purpose && <p>{w.purpose}</p>}<strong>{status} · {connection}</strong></div></header>
    <WorkflowRealtime enabled workflow={w.id}/>
    <ValueEditor key={w.id} org={story.org} workflow={w.id} client={story.client} editor={story.editor}/>
    <section className="workflow-performance"><h2>Technical operation</h2><p>{story.success} successful executions · {story.failed} historical failures</p>
      {last && <p>Latest completed execution {failure?"failed":"succeeded"} · {new Date(last).toUTCString()}</p>}
      {issues.map(i=><p key={i.id}><Link href={`/internal/incidents/${i.id}`}>{i.title}</Link> · {i.status}</p>)}</section>
    <section className="workflow-performance"><h2>Business performance</h2>{m ? <><h3>{m.name}</h3>
      <p>{m.n ? `${formatUnitValue(m.median_value,m.unit)} median across the latest ${m.n} representative measurements` : "Awaiting the first representative measurement"} · Source {m.source_status ?? "unavailable"}</p>
      <p>{m.baseline ? `Verified baseline · ${formatUnitValue(m.baseline.value,m.unit)} · ${formatDate(m.baseline.verified_at)}` : m.n>=m.floor ? "Baseline evidence ready for review" : "Collecting baseline evidence"}</p>
      {comparison && <p>{comparison.message ?? `Current median ${formatUnitValue(comparison.median!,m.unit)} across ${comparison.count} observations after the reference period${comparison.favorable == null ? "" : ` · ${Math.abs(comparison.favorable).toFixed(1)}% ${comparison.favorable===0 ? "change" : comparison.favorable>0?"better":"worse"} than baseline`}`}</p>}
      <TimeSeriesChart deployedAt={deployed} points={[...m.samples].reverse().map(s=>({id:s.id,date:s.measured_at,label:new Date(s.measured_at).toUTCString(),value:s.measured_value,status:"observed"}))} references={m.baseline && !comparison?.message ? [{label:"Verified baseline",tone:"baseline",value:m.baseline.value}] : []} valueFormatter={v=>formatUnitValue(v,m.unit)}/>
      <form action={openClientRecord.bind(null,story.org,"/measurement?metric="+m.metricId+"&workflow="+w.id)}>
        <button>Review definition and evidence →</button>
      </form></> : <p>Choose a linked measure with an active measurement definition to track performance here.</p>}</section>
    {investigations.map(i=><section key={i.objective} className="workflow-performance"><h2>Related process investigation</h2><p>{i.objective} · {i.status.replaceAll("_"," ")}</p>{i.investigation_questions?.filter(q=>q.status==="open").slice(0,1).map(q=><p key={q.question}>{q.question}</p>)}{i.investigation_recommendations?.filter(r=>["recommended","approved_for_architecture"].includes(r.status)).map(r=><p key={r.status}>Reviewed recommendation · {r.expected_operational_outcome}</p>)}</section>)}
    {implementation && <section className="workflow-performance"><h2>{implementation.name}</h2><p>{implementation.status.replaceAll("_"," ")} · {implementation.desired_outcome}</p>{deployed && <p>Deployed {formatDate(deployed)}</p>}</section>}
    <section className="workflow-performance"><h2>Economic impact</h2>{story.models.length ? story.models.map(v=><article key={v.id}><h3>{v.name}</h3><p>{v.economicMechanism ?? v.calculationMethod}</p><dl>{[["Estimated annual",v.expectedAnnualValue],["Observed",v.observedEconomicValue],["Realized",v.realizedValue],["Verified realized",v.verifiedRealizedValue]].map(([label,amount])=><div key={String(label)}><dt>{label}</dt><dd>{formatCurrency(typeof amount==="number"?amount:null,v.currencyCode)}</dd></div>)}</dl></article>) : <p>Economic impact not yet established.</p>}</section>
    <section className="workflow-performance"><h2>What happens next</h2><p>{action}</p></section></main>;
}
