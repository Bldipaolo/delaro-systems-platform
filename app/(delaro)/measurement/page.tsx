import { notFound } from "next/navigation";
import Link from "next/link";
import { EvidenceState } from "@/components/analytics/evidence-state";
import { DataSection, InternalPage } from "@/components/internal/methodology";
import { MeasurementAnalytics } from "@/components/internal/measurement-analytics";
import { formatUnitValue } from "@/lib/analytics/format";
import { requireInternalUserContext } from "@/lib/auth/context";
import { getInternalMeasurement } from "@/lib/data/internal-measurement";
import { createClient } from "@/lib/supabase/server";
import { excludeMetricObservation, generateBaselineCandidate, reviewBaselineCandidate, reviewMetricResult, saveMeasurementSpecification, saveMetric, saveMetricTarget, submitMetricBaseline, submitMetricEvidence, submitMetricObservation } from "./actions";
import { MetricIngestionPanel } from "@/components/measurement/metric-ingestion-panel";

export default async function MeasurementPage({ searchParams }: { searchParams: Promise<{ metric?: string; workflow?: string }> }) {
  const {metric:selected,workflow} = await searchParams;
  const context = await requireInternalUserContext();
  const { metrics: allMetrics } = await getInternalMeasurement();
  const client = context ? await createClient() : null;
  const organizationId = context?.organization.id;
  const [processesResult, initiativesResult, evidenceResult, baselinesResult, observationsResult, workflowsResult, workflowMetricsResult, specificationsResult, candidatesResult, exclusionsResult] = client && organizationId
    ? await Promise.all([
        client.from("processes").select("id,name").eq("organization_id", organizationId),
        client.from("initiatives").select("id,title").eq("organization_id", organizationId),
        client.from("measurement_evidence").select("id,metric_id,source_reference,verification_status,client_visible").eq("organization_id", organizationId),
        client.from("metric_baselines").select("id,metric_id,value,verification_status").eq("organization_id", organizationId),
        client.from("metric_observations").select("id,metric_id,measured_value,verification_status,measured_at,observation_classification,processing_started_at,processing_completed_at,duration_basis,workflow_version,measurement_specification_id,measurement_definition_version,provenance_validated").eq("organization_id", organizationId).order("measured_at", { ascending: false }),
        client.from("implementation_workflows").select("id,workflow_name").eq("organization_id", organizationId).neq("operational_status", "retired").order("workflow_name"),
        client.from("workflow_metrics").select("workflow_id,metric_id").eq("organization_id", organizationId),
        client.from("measurement_specifications").select("id,metric_id,workflow_id,spec_key,name,measurement_kind,canonical_unit,metric_role,measurement_basis,start_boundary_description,completion_boundary_description,expected_sample_size,expected_aggregation,provenance_policy,minimum_baseline_sample_count,baseline_statistic,workflow_version_policy,definition_version,status").eq("organization_id", organizationId).order("created_at", { ascending: false }),
        client.from("metric_baseline_candidates").select("id,metric_id,measurement_specification_id,status,sample_count,window_start,window_end,statistic_used,candidate_value,minimum,maximum,median,p75,p90,iqr,mad,excluded_counts,workflow_versions,measurement_definition_versions,provenance_status,review_notes,created_at").eq("organization_id", organizationId).order("created_at", { ascending: false }),
        client.from("metric_observation_exclusions").select("observation_id,reason").eq("organization_id", organizationId),
      ])
    : [null, null, null, null, null, null, null, null, null, null];
  if ([processesResult, initiativesResult, evidenceResult, baselinesResult, observationsResult, workflowsResult, workflowMetricsResult, specificationsResult, candidatesResult, exclusionsResult].some((result) => result?.error))
    throw new Error("Unable to load measurement workflow.");
  const processes = processesResult?.data ?? [];
  const initiatives = initiativesResult?.data ?? [];
  const evidence = evidenceResult?.data ?? [];
  const baselines = baselinesResult?.data ?? [];
  const observations = observationsResult?.data ?? [];
  const workflows = workflowsResult?.data ?? [];
  const workflowMetrics = workflowMetricsResult?.data ?? [];
  const specifications = specificationsResult?.data ?? [];
  // A shared measurement must be edited at organization level. Never open its other workflow's records here.
  const metrics = workflow ? allMetrics.filter(m => {
    const links = workflowMetrics.filter(l => l.metric_id === m.id);
    return m.id === selected && links.length === 1 && links[0].workflow_id === workflow &&
      !specifications.some(s => s.metric_id === m.id && s.workflow_id !== workflow);
  }) : allMetrics;
  if (workflow && !workflows.some(w => w.id === workflow)) notFound();
  if (workflow && !metrics.length) return <main className="content"><h1>Workflow measurements</h1>
    <p>No individual measure is available for review here. Shared measures are managed across the workspace.</p>
    <Link href="/measurement">All workspace measures →</Link></main>;
  const candidates = candidatesResult?.data ?? [];
  const excludedObservationIds = new Set((exclusionsResult?.data ?? []).map((item) => item.observation_id));

  return <InternalPage stage="Measure / definitions" title="Metrics" description="Analyze verified performance, then enter and review measurement records in the controlled workbench below." demo={!context}>
    {workflow && <Link href="/measurement">All workspace measures →</Link>}
    <MeasurementAnalytics key={workflow ?? "all"} metrics={metrics}/>

    {context && <section className="internal-workbench" aria-labelledby="measurement-workbench-title">
      <div className="analytics-section-heading"><div><h2 id="measurement-workbench-title">Measurement workbench</h2><p>Definitions, evidence, baselines, observations, and verification actions are kept together without competing with the analytical view.</p></div><span>Internal controls</span></div>
      <details className="workbench-group"><summary>Define a new measure</summary><form action={saveMetric} className="pilot-form">
        <label>Name<input name="name" minLength={2} required/></label><label>Description<textarea name="description"/></label>
        <label>Unit<input name="unit" placeholder="minutes, orders, %" required/></label>
        <label>Metric type<select name="metricType"><option value="duration">Duration</option><option value="percentage">Percentage</option><option value="count">Count</option><option value="currency">Currency</option><option value="rate">Rate</option><option value="ratio">Ratio</option><option value="other">Other</option></select></label>
        <label>Improvement direction<select name="improvementDirection"><option value="decrease">Decrease</option><option value="increase">Increase</option><option value="target">Target</option></select></label>
        <label>Process<select name="processId" defaultValue=""><option value="">None</option>{processes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Improvement<select name="initiativeId" defaultValue=""><option value="">None</option>{initiatives.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <label>Measurement method<textarea name="measurementMethod"/></label><label>Cadence<input name="cadence" placeholder="e.g. monthly"/></label>
        <label className="pilot-check"><input type="checkbox" name="clientVisible"/> Publish definition to client</label>
        <label className="pilot-check"><input type="checkbox" name="autoPublishObservations"/> Publish authenticated observations as observed (not verified)</label>
        <button type="submit">Save metric</button>
      </form></details>

      <DataSection title={`Manage measures · ${metrics.length}`} empty="No measures have been defined yet.">{metrics.map((metric) => {
        const sources = evidence.filter((item) => item.metric_id === metric.id);
        const baseline = baselines.find((item) => item.metric_id === metric.id && ["pending", "submitted"].includes(item.verification_status))
          ?? baselines.find((item) => item.metric_id === metric.id && item.verification_status === "verified")
          ?? baselines.find((item) => item.metric_id === metric.id);
        const pending = observations.filter((item) => item.metric_id === metric.id && ["pending", "submitted"].includes(item.verification_status));
        const linkedWorkflows = workflows.filter((workflow) => workflowMetrics.some((link) => link.metric_id === metric.id && link.workflow_id === workflow.id));
        const specification = specifications.find((item) => item.metric_id === metric.id && item.status === "active");
        const candidate = candidates.find((item) => item.metric_id === metric.id);
        const eligibleCount = observations.filter((item) => item.metric_id === metric.id && !excludedObservationIds.has(item.id)
          && (specification?.provenance_policy === "strict_production"
            ? item.observation_classification === "representative" && item.provenance_validated
              && item.measurement_specification_id === specification.id && item.measurement_definition_version === specification.definition_version
            : !["synthetic_connectivity", "controlled_internal"].includes(item.observation_classification))).length;
        return <details className="workbench-record" id={`metric-${metric.id}`} open={selected===metric.id} key={metric.id}><summary><span><strong>{metric.name}</strong><small>{metric.measurementMethod ?? "Measurement method not documented"}</small></span><span><EvidenceState status={pending.length ? "submitted" : metric.currentValue === null ? "pending" : "verified"} label={pending.length ? `${pending.length} awaiting review` : metric.currentValue === null ? "No verified actual" : formatUnitValue(metric.currentValue, metric.unit)}/></span></summary>
          <div className="pilot-editors">
            {!specification ? <details className="pilot-editor"><summary>Define workflow measurement</summary><form action={saveMeasurementSpecification} className="pilot-form">
              <input type="hidden" name="metricId" value={metric.id}/>
              <label>Workflow<select name="workflowId" required defaultValue=""><option value="">Choose workflow</option>{linkedWorkflows.map((workflow) => <option key={workflow.id} value={workflow.id}>{workflow.workflow_name}</option>)}</select></label>
              <label>Specification name<input name="name" defaultValue={metric.name} required/></label>
              <label>Specification key<input name="specKey" pattern="[a-z][a-z0-9-]{2,63}" placeholder="processing-duration" required/></label>
              <label>Description<textarea name="description"/></label>
              <label>Measurement kind<select name="measurementKind" defaultValue={metric.unit.toLowerCase().includes("second") || metric.unit.toLowerCase().includes("minute") ? "duration" : "count"}>{["duration","count","rate","percentage","currency","quantity","binary","ratio"].map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></label>
              <label>Metric role<select name="metricRole" defaultValue="workflow_performance"><option value="system_health">System health</option><option value="workflow_performance">Workflow performance</option><option value="process_performance">Process performance</option><option value="business_outcome">Business outcome</option><option value="economic_outcome">Economic outcome</option></select></label>
              <label>Measurement basis<textarea name="measurementBasis" placeholder="What the reported value represents" minLength={3} required/></label>
              <label>Start boundary<textarea name="startBoundary" placeholder="Required for duration metrics"/></label><label>Completion boundary<textarea name="completionBoundary" placeholder="Required for duration metrics"/></label>
              <label>Expected sample size<input name="expectedSampleSize" type="number" min="1" defaultValue="1" required/></label>
              <label>Expected aggregation<input name="expectedAggregation" defaultValue="individual completed execution" required/></label>
              <label>Provenance policy<select name="provenancePolicy" defaultValue="legacy_compatible"><option value="legacy_compatible">Legacy-compatible</option><option value="strict_production">Strict production</option></select></label>
              <label>Minimum baseline samples<input name="minimumBaselineSampleCount" type="number" min="2" defaultValue="5" required/></label>
              <label>Baseline statistic<select name="baselineStatistic"><option value="median">Median</option><option value="mean">Mean</option><option value="latest">Latest</option></select></label>
              <label>Workflow version policy<select name="workflowVersionPolicy"><option value="warn_on_change">Warn on change</option><option value="require_consistent">Require one version</option><option value="not_required">Not required</option></select></label>
              <label className="pilot-check"><input type="checkbox" name="strictAcknowledgement"/> Strict mode is instrumented and historical unclassified data may be excluded</label>
              <button type="submit">Save measurement specification</button>
            </form></details> : <div className="methodology-inline-form"><span><strong>{specification.name}</strong> · {specification.provenance_policy === "strict_production" ? "Strict production" : "Legacy-compatible"} · {specification.metric_role.replaceAll("_", " ")} · definition v{specification.definition_version}</span><EvidenceState status={eligibleCount >= specification.minimum_baseline_sample_count ? "submitted" : "pending"} label={eligibleCount >= specification.minimum_baseline_sample_count ? `${eligibleCount} eligible · candidate available` : `${eligibleCount} / ${specification.minimum_baseline_sample_count} eligible · insufficient evidence`}/></div>}
            <details className="pilot-editor"><summary>Add source evidence</summary><form action={submitMetricEvidence} className="pilot-form">
              <input type="hidden" name="metricId" value={metric.id}/>
              <label>Source type<select name="sourceType">{["system_export","document","manual_record","audit","other"].map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select></label>
              <label>Source reference<input name="sourceReference" minLength={3} required/></label><label>Description<textarea name="description"/></label>
              <label className="pilot-check"><input type="checkbox" name="clientVisible"/> Client may see this source once verified</label><button type="submit">Submit evidence for review</button>
            </form></details>
            <details className="pilot-editor"><summary>Set expected target</summary><form action={saveMetricTarget} className="pilot-form">
              <input type="hidden" name="metricId" value={metric.id}/><label>Target value<input name="value" type="number" step="any" required/></label>
              <label>Target date<input name="targetDate" type="date"/></label><label>Rationale<textarea name="rationale"/></label><button type="submit">Save target</button>
            </form></details>
            {(!specification || specification.provenance_policy === "legacy_compatible") && (!baseline || baseline.verification_status === "rejected") && <details className="pilot-editor"><summary>{baseline ? "Revise rejected baseline" : "Submit baseline"}</summary><form action={submitMetricBaseline} className="pilot-form">
              <input type="hidden" name="metricId" value={metric.id}/><label>Baseline value<input name="value" type="number" step="any" required/></label>
              <label>Period start<input name="periodStart" type="date"/></label><label>Period end<input name="periodEnd" type="date"/></label><label>Source description<textarea name="sourceDescription"/></label>
              <label>Evidence<select name="evidenceId" required><option value="">Choose source</option>{sources.map((item) => <option key={item.id} value={item.id}>{item.source_reference} · {item.verification_status}</option>)}</select></label><button type="submit">Submit baseline for review</button>
            </form></details>}
            <details className="pilot-editor"><summary>Record actual observation</summary><form action={submitMetricObservation} className="pilot-form">
              <input type="hidden" name="metricId" value={metric.id}/><label>Measured value<input name="value" type="number" step="any" required/></label>
              <label>Period start<input name="periodStart" type="date"/></label><label>Period end<input name="periodEnd" type="date"/></label><label>Source description<textarea name="sourceDescription"/></label>
              <label>Evidence<select name="evidenceId" required><option value="">Choose source</option>{sources.map((item) => <option key={item.id} value={item.id}>{item.source_reference} · {item.verification_status}</option>)}</select></label><button type="submit">Submit observation for review</button>
            </form></details>
            <MetricIngestionPanel metricId={metric.id} metricName={metric.name} unit={metric.unit} workflows={linkedWorkflows.map((workflow) => ({ id: workflow.id, name: workflow.workflow_name }))} specification={specification ? { id: specification.id, key: specification.spec_key, kind: specification.measurement_kind, version: specification.definition_version, basis: specification.measurement_basis, aggregation: specification.expected_aggregation, sampleSize: specification.expected_sample_size } : null}/>
            {specification && !candidate && <form action={generateBaselineCandidate} className="methodology-inline-form"><input type="hidden" name="specificationId" value={specification.id}/><span>{eligibleCount >= specification.minimum_baseline_sample_count ? "Eligible evidence is ready for a descriptive candidate." : "Insufficient representative evidence. Candidate creation remains locked."}</span><button type="submit" disabled={eligibleCount < specification.minimum_baseline_sample_count}>Generate baseline candidate</button></form>}
            {candidate && <details id={`candidate-${candidate.id}`} className="pilot-editor" open={candidate.status === "pending"}><summary>Baseline candidate · {candidate.status.replaceAll("_", " ")}</summary><div className="pilot-form">
              <p>{candidate.sample_count} eligible samples · {candidate.statistic_used} {formatUnitValue(Number(candidate.candidate_value), metric.unit)} · window {new Date(candidate.window_start).toLocaleDateString("en-US")}–{new Date(candidate.window_end).toLocaleDateString("en-US")}</p>
              <p>Range {formatUnitValue(Number(candidate.minimum), metric.unit)}–{formatUnitValue(Number(candidate.maximum), metric.unit)} · p75 {formatUnitValue(Number(candidate.p75), metric.unit)} · p90 {formatUnitValue(Number(candidate.p90), metric.unit)} · IQR {formatUnitValue(Number(candidate.iqr), metric.unit)} · MAD {formatUnitValue(Number(candidate.mad), metric.unit)}</p>
              <p>{candidate.provenance_status.replaceAll("_", " ")} · workflow versions {candidate.workflow_versions.length ? candidate.workflow_versions.join(", ") : "not reported"} · definition versions {candidate.measurement_definition_versions.join(", ")}</p>
              {candidate.status === "pending" && <form action={reviewBaselineCandidate} className="pilot-form"><input type="hidden" name="candidateId" value={candidate.id}/><label>Verified published evidence<select name="evidenceId" defaultValue=""><option value="">Required to verify</option>{sources.filter((item) => item.verification_status === "verified" && item.client_visible).map((item) => <option key={item.id} value={item.id}>{item.source_reference}</option>)}</select></label><label>Review notes<textarea name="reviewNotes"/></label><div><button name="outcome" value="verified" type="submit">Verify baseline</button><button name="outcome" value="more_data_required" type="submit">Request more data</button><button name="outcome" value="rejected" type="submit">Reject</button></div></form>}
            </div></details>}
            {baseline && ["pending", "submitted"].includes(baseline.verification_status) && <form action={reviewMetricResult} className="methodology-inline-form"><input type="hidden" name="kind" value="baseline"/><input type="hidden" name="id" value={baseline.id}/><span>Baseline {Number(baseline.value).toLocaleString("en-US")} · {baseline.verification_status}</span><button name="outcome" value="verified" type="submit">Verify baseline</button><button name="outcome" value="rejected" type="submit">Reject</button></form>}
            {pending.map((item) => {
              const reviewable = specification?.provenance_policy === "strict_production"
                ? item.observation_classification === "representative" && item.provenance_validated
                  && item.measurement_specification_id === specification.id && item.measurement_definition_version === specification.definition_version
                : item.observation_classification !== "synthetic_connectivity" && item.observation_classification !== "controlled_internal";
              const label = item.observation_classification === "synthetic_connectivity" ? "Connectivity check"
                : item.observation_classification === "controlled_internal" ? "Controlled internal"
                : item.observation_classification === "representative" ? "Representative activity" : "Unclassified observation";
              return <div key={item.id}><form action={reviewMetricResult} className="methodology-inline-form"><input type="hidden" name="kind" value="observation"/><input type="hidden" name="id" value={item.id}/><span>{label} · {Number(item.measured_value).toLocaleString("en-US")} · {item.verification_status}{item.duration_basis ? ` · ${item.duration_basis.replaceAll("_", " ")}` : ""}{item.workflow_version ? ` · ${item.workflow_version}` : ""}</span>{reviewable && <button name="outcome" value="verified" type="submit">Verify</button>}<button name="outcome" value="rejected" type="submit">Reject</button></form>{!excludedObservationIds.has(item.id) && <details className="pilot-editor"><summary>Exclude with audit reason</summary><form action={excludeMetricObservation} className="pilot-form"><input type="hidden" name="observationId" value={item.id}/><input type="hidden" name="metricId" value={metric.id}/><input type="hidden" name="specificationId" value={item.measurement_specification_id ?? ""}/><label>Reason<select name="reason"><option value="instrumentation_failure">Instrumentation failure</option><option value="duplicate">Duplicate</option><option value="known_nonrepresentative">Known nonrepresentative event</option><option value="corrupted_boundaries">Corrupted boundary data</option></select></label><label>Explanation<textarea name="explanation" minLength={3} required/></label><button type="submit">Record exclusion</button></form></details>}</div>;
            })}
          </div>
        </details>;
      })}</DataSection>
    </section>}
  </InternalPage>;
}
