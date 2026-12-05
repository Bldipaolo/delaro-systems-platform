import Link from "next/link";
import { addHypothesisEvidence, confirmConstraintHypothesis, linkExistingConstraint, promoteHypothesisToOpportunity, saveHypothesisNotes, updateHypothesisStatus } from "@/app/(delaro)/internal/intelligence/constraints/actions";
import { IntelligenceSubnav } from "@/components/intelligence/intelligence-subnav";
import { signalDate, signalLabel } from "@/components/intelligence/signal-format";
import type { ConstraintHypothesisView, ConstraintIntelligenceFilters, ConstraintIntelligenceWorkspace as Workspace } from "@/lib/constraint-intelligence/view-types";

function queryString(filters: ConstraintIntelligenceFilters, id?: string) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key === "organizationId" ? "organization" : key, value);
  if (id) params.set("id", id);
  return params.toString();
}

function ScoreBreakdown({ hypothesis }: { hypothesis: ConstraintHypothesisView }) {
  const labels: Record<string, string> = {
    evidenceStrength: "Evidence strength", processConcentration: "Process concentration", crossMetricAgreement: "Independent agreement",
    sourceTrust: "Source trust", mappingQuality: "Mapping quality", recurrence: "Recurrence", economicRelevance: "Economic relevance",
    counterevidenceDeduction: "Counterevidence deduction", unknownsDeduction: "Unknowns deduction",
  };
  return <dl className="hypothesis-score-breakdown">
    {Object.entries(labels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{Number(hypothesis.scoreComponents[key] ?? 0).toFixed(0)}</dd></div>)}
  </dl>;
}

function HypothesisLedgerRow({ hypothesis, selected, filters }: { hypothesis: ConstraintHypothesisView; selected: boolean; filters: ConstraintIntelligenceFilters }) {
  return <Link href={`/internal/intelligence/constraints?${queryString(filters, hypothesis.id)}`} className="hypothesis-ledger-row" aria-current={selected ? "true" : undefined}>
    <span className={`hypothesis-confidence hypothesis-confidence-${hypothesis.confidence}`}>{signalLabel(hypothesis.confidence)}</span>
    <span className="hypothesis-ledger-copy"><strong>{hypothesis.title}</strong><small>{hypothesis.organizationName} · {hypothesis.processName ?? "Process not mapped"}</small></span>
    <span className="hypothesis-ledger-state">{signalLabel(hypothesis.severity)} severity · {hypothesis.persistencePeriods} persistent {hypothesis.persistencePeriods === 1 ? "period" : "periods"} · {signalLabel(hypothesis.status)}</span>
    <time dateTime={hypothesis.lastEvaluatedAt}>{signalDate(hypothesis.lastEvaluatedAt)}</time>
  </Link>;
}

function EvidenceList({ hypothesis }: { hypothesis: ConstraintHypothesisView }) {
  const records = [
    ...hypothesis.supportingSignals.map((item) => ({ id: item.id, kind: "Supporting signal", title: item.title, note: item.rationale, meta: `${signalLabel(item.severity)} · ${signalLabel(item.confidence)} confidence` })),
    ...hypothesis.counterSignals.map((item) => ({ id: item.id, kind: "Counterevidence signal", title: item.title, note: item.rationale, meta: `${signalLabel(item.severity)} · ${signalLabel(item.confidence)} confidence` })),
    ...hypothesis.evidence.map((item) => ({ id: item.id, kind: signalLabel(item.kind), title: item.note, note: `${signalLabel(item.sourceType)} · ${signalLabel(item.verificationState)}`, meta: signalDate(item.createdAt) })),
  ];
  return records.length ? <ol className="hypothesis-evidence-list">{records.map((item) => <li key={`${item.kind}-${item.id}`}><span>{item.kind}</span><div><strong>{item.title}</strong><p>{item.note}</p></div><small>{item.meta}</small></li>)}</ol>
    : <p className="hypothesis-muted">No linked evidence records are available.</p>;
}

function ReviewActions({ hypothesis, workspace }: { hypothesis: ConstraintHypothesisView; workspace: Workspace }) {
  if (!workspace.editable || hypothesis.status === "confirmed") return null;
  const canInvestigate = hypothesis.status === "candidate" || hypothesis.status === "rejected" || hypothesis.status === "supported";
  const canSupport = hypothesis.status === "investigating";
  const canReject = hypothesis.status !== "rejected";
  return <section className="hypothesis-review" aria-labelledby="hypothesis-review-title">
    <div><h3 id="hypothesis-review-title">Human review</h3><p>Status changes record analyst judgment. They do not create a formal constraint or an opportunity.</p></div>
    <form action={updateHypothesisStatus} className="signal-action-row">
      <input type="hidden" name="organizationId" value={hypothesis.organizationId}/><input type="hidden" name="hypothesisId" value={hypothesis.id}/>
      {canInvestigate && <button name="status" value="investigating">{hypothesis.status === "rejected" ? "Reopen investigation" : "Investigate"}</button>}
      {canSupport && <button className="signal-primary-action" name="status" value="supported">Mark supported</button>}
      {canReject && <button name="status" value="rejected">Reject hypothesis</button>}
    </form>
  </section>;
}

const diagnosticDimensions = [
  ["financialImpact", "Financial impact"], ["frequency", "Frequency"], ["addressability", "Addressability"],
  ["measurementQuality", "Measurement quality"], ["strategicLeverage", "Strategic leverage"],
  ["implementationDifficulty", "Implementation difficulty"], ["organizationalComplexity", "Organizational complexity"], ["risk", "Risk"],
] as const;

function HumanDecisionGates({ hypothesis, workspace }: { hypothesis: ConstraintHypothesisView; workspace: Workspace }) {
  if (!workspace.editable) return null;
  if (hypothesis.status === "supported") return <section className="hypothesis-decision-gate" aria-labelledby="confirm-hypothesis-title">
    <div className="hypothesis-gate-intro"><p className="eyebrow">Human decision gate</p><h3 id="confirm-hypothesis-title">Confirm a formal constraint</h3><p>Confirmation records an analyst decision and carries the supporting signal lineage into the formal constraint. The record remains internal until it is separately published.</p></div>
    <form action={confirmConstraintHypothesis} className="hypothesis-form hypothesis-gate-form">
      <input type="hidden" name="organizationId" value={hypothesis.organizationId}/><input type="hidden" name="hypothesisId" value={hypothesis.id}/>
      <label className="hypothesis-form-wide">Existing formal constraint<select name="existingConstraintId" defaultValue={hypothesis.linkedConstraintId ?? ""}><option value="">Create a new formal constraint</option>{workspace.constraints.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="hypothesis-form-wide">Confirmed issue<textarea name="issueDescription" minLength={10} maxLength={2000} rows={3} defaultValue={hypothesis.summary} required/></label>
      <label>Severity<select name="severity" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
      <label>Frequency<select name="frequency" defaultValue="occasional"><option value="rare">Rare</option><option value="occasional">Occasional</option><option value="frequent">Frequent</option><option value="continuous">Continuous</option></select></label>
      <button type="submit">Confirm constraint</button>
    </form>
  </section>;
  if (hypothesis.status === "confirmed" && !hypothesis.opportunityId) return <section className="hypothesis-decision-gate" aria-labelledby="promote-hypothesis-title">
    <div className="hypothesis-gate-intro"><p className="eyebrow">Human decision gate</p><h3 id="promote-hypothesis-title">Create an opportunity</h3><p>Translate the confirmed operating constraint into the existing diagnostic framework. Scores require explicit analyst input. Financial value remains blank until it is supported separately.</p></div>
    <details className="hypothesis-promotion"><summary>Open diagnostic assessment</summary><form action={promoteHypothesisToOpportunity} className="hypothesis-form hypothesis-gate-form">
      <input type="hidden" name="organizationId" value={hypothesis.organizationId}/><input type="hidden" name="hypothesisId" value={hypothesis.id}/>
      <label>Opportunity title<input name="title" minLength={3} maxLength={160} defaultValue={hypothesis.title.replace(/\s+constraint candidate$/i, "")} required/></label>
      <label>Process<input name="processLabel" minLength={2} maxLength={120} defaultValue={hypothesis.processName ?? ""} required/></label>
      <label className="hypothesis-form-wide">Current-state problem<textarea name="currentStateProblem" minLength={10} maxLength={4000} rows={3} defaultValue={hypothesis.summary} required/></label>
      <label className="hypothesis-form-wide">Root cause, if established<textarea name="rootCause" maxLength={4000} rows={3}/></label>
      <label className="hypothesis-form-wide">Business consequence<textarea name="businessConsequence" minLength={10} maxLength={4000} rows={3} required/></label>
      <label>Evidence quality<select name="evidenceQuality" defaultValue="" required><option value="" disabled>Select quality</option><option value="Low">Low</option><option value="Medium">Medium</option><option value="High">High</option></select></label>
      {diagnosticDimensions.map(([name, label]) => <label key={name}>{label}<select name={name} defaultValue="" required><option value="" disabled>Select 1–5</option>{[1,2,3,4,5].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>)}
      <p className="hypothesis-form-wide hypothesis-form-note">No annual value is created here. Economic impact requires a separate value model and evidence.</p>
      <button type="submit">Create private opportunity</button>
    </form></details>
  </section>;
  return null;
}

function HypothesisInspector({ hypothesis, workspace }: { hypothesis: ConstraintHypothesisView; workspace: Workspace }) {
  return <article className="hypothesis-inspector" aria-labelledby="hypothesis-title">
    <header className="hypothesis-inspector-header"><div><span className={`hypothesis-confidence hypothesis-confidence-${hypothesis.confidence}`}>{signalLabel(hypothesis.confidence)} confidence</span><h2 id="hypothesis-title">{hypothesis.title}</h2><p>{hypothesis.summary}</p></div><div className="hypothesis-score"><strong>{hypothesis.confidenceScore.toFixed(0)}</strong><span>Evidence score / 100</span></div></header>
    <div className="hypothesis-caution"><strong>Analytical boundary</strong><span>This record is a testable hypothesis, not a confirmed cause, recommendation, or financial claim.</span></div>
    <section className="hypothesis-section"><div className="hypothesis-section-heading"><div><p className="eyebrow">Why it surfaced</p><h3>Evidence pattern</h3></div><span>{hypothesis.supportingSignals.length} supporting signals · {hypothesis.persistencePeriods} persistent periods · {hypothesis.counterSignals.length + hypothesis.evidence.filter((item) => item.kind === "counterevidence").length} counterevidence records</span></div><ScoreBreakdown hypothesis={hypothesis}/></section>
    <section className="hypothesis-section"><div className="hypothesis-section-heading"><div><p className="eyebrow">Evidence ledger</p><h3>Support and counterevidence</h3></div></div><EvidenceList hypothesis={hypothesis}/></section>
    <div className="hypothesis-context-grid">
      <section><p className="eyebrow">Operational context</p><h3>Where the pattern occurs</h3><dl className="signal-facts"><div><dt>Area</dt><dd>{hypothesis.operationalAreaName ?? "Not mapped"}</dd></div><div><dt>Process</dt><dd>{hypothesis.processName ?? "Not mapped"}</dd></div><div><dt>Step</dt><dd>{hypothesis.stepName ?? "Not established"}</dd></div><div><dt>System</dt><dd>{hypothesis.systemName ?? "Not established"}</dd></div><div><dt>Evidence window</dt><dd>{hypothesis.windowStart && hypothesis.windowEnd ? `${signalDate(hypothesis.windowStart)} — ${signalDate(hypothesis.windowEnd)}` : "Not available"}</dd></div><div><dt>Economic context</dt><dd>{hypothesis.economicContextPresent ? "Related context exists; no loss inferred" : "No related context"}</dd></div></dl></section>
      <section><p className="eyebrow">Open questions</p><h3>Unknowns to resolve</h3>{hypothesis.unknowns.length ? <ul className="hypothesis-list">{hypothesis.unknowns.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="hypothesis-muted">No unknowns recorded.</p>}</section>
    </div>
    <section className="hypothesis-section"><div className="hypothesis-section-heading"><div><p className="eyebrow">Investigation</p><h3>Suggested validation work</h3></div></div><ol className="hypothesis-investigation-list">{hypothesis.investigationSuggestions.map((item, index) => <li key={item}><span>{String(index + 1).padStart(2, "0")}</span>{item}</li>)}</ol></section>
    {workspace.editable && <section className="hypothesis-editor-grid">
      <details><summary>Add evidence or counterevidence</summary><form action={addHypothesisEvidence} className="hypothesis-form"><input type="hidden" name="organizationId" value={hypothesis.organizationId}/><input type="hidden" name="hypothesisId" value={hypothesis.id}/><label>Record type<select name="kind" defaultValue="supporting"><option value="supporting">Supporting evidence</option><option value="counterevidence">Counterevidence</option><option value="unknown">Unknown</option><option value="investigation">Investigation note</option></select></label><label>Verification<select name="verificationState" defaultValue="observed"><option value="observed">Observed</option><option value="verified">Verified</option><option value="disputed">Disputed</option></select></label><label className="hypothesis-form-wide">Evidence note<textarea name="note" minLength={3} maxLength={2000} rows={4} required/></label><button type="submit">Add append-only record</button></form></details>
      <details><summary>Analyst notes</summary><form action={saveHypothesisNotes} className="hypothesis-form"><input type="hidden" name="organizationId" value={hypothesis.organizationId}/><input type="hidden" name="hypothesisId" value={hypothesis.id}/><label className="hypothesis-form-wide">Internal notes<textarea name="analystNotes" maxLength={10000} rows={5} defaultValue={hypothesis.analystNotes ?? ""}/></label><button type="submit">Save internal notes</button></form></details>
      <details><summary>Link an existing constraint</summary><form action={linkExistingConstraint} className="hypothesis-form"><input type="hidden" name="organizationId" value={hypothesis.organizationId}/><input type="hidden" name="hypothesisId" value={hypothesis.id}/><label className="hypothesis-form-wide">Formal constraint<select name="constraintId" defaultValue={hypothesis.linkedConstraintId ?? ""}><option value="">No linked constraint</option>{workspace.constraints.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="submit">Save constraint link</button></form></details>
    </section>}
    <ReviewActions hypothesis={hypothesis} workspace={workspace}/>
    <HumanDecisionGates hypothesis={hypothesis} workspace={workspace}/>
    <section className="hypothesis-links"><h3>Downstream records</h3><dl><div><dt>Formal constraint</dt><dd>{hypothesis.linkedConstraintName ?? "Not confirmed"}{hypothesis.status === "confirmed" && hypothesis.linkedConstraintId ? <><br/><Link href={`/internal/intelligence/investigations?organization=${hypothesis.organizationId}`}>Open investigation workspace</Link></> : null}</dd></div><div><dt>Opportunity</dt><dd>{hypothesis.opportunityName ?? "Not created"}</dd></div></dl></section>
    <section className="signal-history"><h3>Audit history</h3>{hypothesis.events.length ? <ol>{hypothesis.events.map((event) => <li key={event.id}><time dateTime={event.occurredAt}>{signalDate(event.occurredAt)}</time><span>{event.summary}</span></li>)}</ol> : <p>No lifecycle events recorded.</p>}</section>
  </article>;
}

export function ConstraintIntelligenceWorkspace({ workspace, filters, selectedId }: { workspace: Workspace; filters: ConstraintIntelligenceFilters; selectedId?: string }) {
  const selected = workspace.hypotheses.find((item) => item.id === selectedId) ?? workspace.hypotheses[0] ?? null;
  const areas = [...new Map(workspace.hypotheses.flatMap((item) => item.operationalAreaId && item.operationalAreaName ? [[item.operationalAreaId, item.operationalAreaName] as const] : [])).entries()];
  return <>
    <IntelligenceSubnav current="constraints"/>
    <form className="signal-filters hypothesis-filters" method="get"><label>Client<select name="organization" defaultValue={workspace.selectedOrganizationId}>{workspace.organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label><label>State<select name="status" defaultValue={filters.status ?? ""}><option value="">All states</option>{["candidate", "investigating", "supported", "confirmed", "rejected"].map((value) => <option key={value} value={value}>{signalLabel(value)}</option>)}</select></label><label>Confidence<select name="confidence" defaultValue={filters.confidence ?? ""}><option value="">All confidence levels</option>{["low", "moderate", "high"].map((value) => <option key={value} value={value}>{signalLabel(value)}</option>)}</select></label><label>Severity<select name="severity" defaultValue={filters.severity ?? ""}><option value="">All severities</option>{["critical", "high", "medium", "low", "info"].map((value) => <option key={value} value={value}>{signalLabel(value)}</option>)}</select></label><label>Area<select name="areaId" defaultValue={filters.areaId ?? ""}><option value="">All areas</option>{areas.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Economic context<select name="economic" defaultValue={filters.economic ?? ""}><option value="">All records</option><option value="present">Context present</option><option value="absent">No context</option></select></label><button type="submit">Apply filters</button><Link href="/internal/intelligence/constraints">Reset</Link></form>
    <div className="signal-result-count" aria-live="polite">{workspace.hypotheses.length} {workspace.hypotheses.length === 1 ? "hypothesis" : "hypotheses"}</div>
    {workspace.hypotheses.length ? <div className="hypothesis-workspace"><section className="hypothesis-ledger" aria-label="Constraint hypotheses">{workspace.hypotheses.map((hypothesis) => <HypothesisLedgerRow key={hypothesis.id} hypothesis={hypothesis} selected={selected?.id === hypothesis.id} filters={filters}/>)}</section>{selected && <HypothesisInspector hypothesis={selected} workspace={workspace}/>}</div> : <section className="signal-empty"><h2>Insufficient evidence for constraint analysis</h2><p>No hypothesis matches this view. Constraint candidates appear only when multiple trusted, related signals overlap in the same operational context. A single alert does not establish a constraint.</p></section>}
  </>;
}
