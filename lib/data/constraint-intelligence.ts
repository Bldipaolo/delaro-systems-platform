import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { requireInternalUserContext } from "@/lib/auth/context";
import { demoConstraintHypotheses } from "@/lib/constraint-intelligence/demo";
import type { ConstraintHypothesisView, ConstraintIntelligenceFilters, ConstraintIntelligenceWorkspace, HypothesisEvidenceView, HypothesisEventView, HypothesisSignalView } from "@/lib/constraint-intelligence/view-types";
import type { HypothesisConfidence, HypothesisStatus } from "@/lib/constraint-intelligence/types";
import { createClient } from "@/lib/supabase/server";

type HypothesisRow = {
  id: string; organization_id: string; title: string; summary: string; hypothesis_type: string;
  status: HypothesisStatus; confidence: HypothesisConfidence; confidence_score: unknown; score_components: Record<string, unknown> | null;
  operational_area_id: string | null; process_id: string | null; step_id: string | null; system_id: string | null;
  current_window_start: string | null; current_window_end: string | null; unknowns: string[] | null;
  investigation_suggestions: string[] | null; analyst_notes: string | null; linked_constraint_id: string | null;
  opportunity_id: string | null; last_evaluated_at: string;
};

const hypothesisSelect = "id,organization_id,title,summary,hypothesis_type,status,confidence,confidence_score,score_components,operational_area_id,process_id,step_id,system_id,current_window_start,current_window_end,unknowns,investigation_suggestions,analyst_notes,linked_constraint_id,opportunity_id,last_evaluated_at";
const asNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0;

export async function getConstraintIntelligenceWorkspace(filters: ConstraintIntelligenceFilters = {}): Promise<ConstraintIntelligenceWorkspace> {
  const context = await requireInternalUserContext();
  if (!context) return {
    hypotheses: demoConstraintHypotheses,
    organizations: [{ id: "demo-northstar", name: "Northstar Manufacturing" }],
    selectedOrganizationId: "demo-northstar",
    constraints: [],
    editable: false,
  };
  const allowedMemberships = context.memberships.filter((membership) => canViewInternalWorkspace(membership.role));
  const allowedIds = new Set(allowedMemberships.map((membership) => membership.organizationId));
  const selectedOrganizationId = filters.organizationId && allowedIds.has(filters.organizationId) ? filters.organizationId : context.organization.id;
  if (!allowedIds.has(selectedOrganizationId)) throw new Error("Internal organization access required.");
  const organizations = context.organizations.filter((organization) => allowedIds.has(organization.id)).map(({ id, name }) => ({ id, name }));
  const organizationNames = new Map(organizations.map((organization) => [organization.id, organization.name]));
  const client = await createClient();
  if (!client) throw new Error("Constraint intelligence is unavailable.");

  let query = client.from("constraint_hypotheses").select(hypothesisSelect)
    .eq("organization_id", selectedOrganizationId).order("last_evaluated_at", { ascending: false }).limit(250);
  if (filters.areaId) query = query.eq("operational_area_id", filters.areaId);
  if (filters.confidence) query = query.eq("confidence", filters.confidence);
  if (filters.status) query = query.eq("status", filters.status);
  const { data, error } = await query;
  if (error) throw new Error("Unable to load constraint hypotheses.");
  const rows = (data ?? []) as HypothesisRow[];
  const hypothesisIds = rows.map((row) => row.id);
  const ids = <T extends keyof HypothesisRow>(key: T) => [...new Set(rows.flatMap((row) => row[key] ? [String(row[key])] : []))];
  const areaIds = ids("operational_area_id");
  const processIds = ids("process_id");
  const stepIds = ids("step_id");
  const systemIds = ids("system_id");
  const constraintIds = ids("linked_constraint_id");
  const opportunityIds = ids("opportunity_id");

  const [areasResult, processesResult, stepsResult, systemsResult, linksResult, evidenceResult, eventsResult, constraintsResult, opportunitiesResult, availableConstraintsResult] = await Promise.all([
    areaIds.length ? client.from("operational_areas").select("id,name").eq("organization_id", selectedOrganizationId).in("id", areaIds) : Promise.resolve({ data: [], error: null }),
    processIds.length ? client.from("processes").select("id,name").eq("organization_id", selectedOrganizationId).in("id", processIds) : Promise.resolve({ data: [], error: null }),
    stepIds.length ? client.from("process_steps").select("id,name").eq("organization_id", selectedOrganizationId).in("id", stepIds) : Promise.resolve({ data: [], error: null }),
    systemIds.length ? client.from("systems").select("id,name").eq("organization_id", selectedOrganizationId).in("id", systemIds) : Promise.resolve({ data: [], error: null }),
    hypothesisIds.length ? client.from("constraint_hypothesis_signal_links").select("hypothesis_id,signal_id,evidence_role,rationale,relevance_score").eq("organization_id", selectedOrganizationId).in("hypothesis_id", hypothesisIds) : Promise.resolve({ data: [], error: null }),
    hypothesisIds.length ? client.from("constraint_hypothesis_evidence").select("id,hypothesis_id,evidence_kind,source_type,note,verification_state,created_at").eq("organization_id", selectedOrganizationId).in("hypothesis_id", hypothesisIds).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    hypothesisIds.length ? client.from("constraint_hypothesis_events").select("id,hypothesis_id,event_type,summary,occurred_at").eq("organization_id", selectedOrganizationId).in("hypothesis_id", hypothesisIds).order("occurred_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    constraintIds.length ? client.from("process_constraints").select("id,issue_description").eq("organization_id", selectedOrganizationId).in("id", constraintIds) : Promise.resolve({ data: [], error: null }),
    opportunityIds.length ? client.from("opportunities").select("id,title").eq("organization_id", selectedOrganizationId).in("id", opportunityIds) : Promise.resolve({ data: [], error: null }),
    client.from("process_constraints").select("id,issue_description").eq("organization_id", selectedOrganizationId).order("created_at", { ascending: false }).limit(250),
  ]);
  const results = [areasResult, processesResult, stepsResult, systemsResult, linksResult, evidenceResult, eventsResult, constraintsResult, opportunitiesResult, availableConstraintsResult];
  if (results.some((result) => result.error)) throw new Error("Unable to load constraint evidence and operational context.");

  const named = (value: unknown, field = "name") => new Map(((value ?? []) as Record<string, string>[]).map((row) => [row.id, row[field]]));
  const areas = named(areasResult.data);
  const processes = named(processesResult.data);
  const steps = named(stepsResult.data);
  const systems = named(systemsResult.data);
  const constraints = named(constraintsResult.data, "issue_description");
  const opportunities = named(opportunitiesResult.data, "title");
  const linkRows = (linksResult.data ?? []) as Array<{ hypothesis_id: string; signal_id: string; evidence_role: HypothesisSignalView["role"]; rationale: string; relevance_score: unknown }>;
  const signalIds = [...new Set(linkRows.map((row) => row.signal_id))];
  const signalsResult = signalIds.length ? await client.from("operational_signals")
    .select("id,title,business_summary,severity,confidence,status,last_observed_at,consecutive_periods")
    .eq("organization_id", selectedOrganizationId).in("id", signalIds) : { data: [], error: null };
  if (signalsResult.error) throw new Error("Unable to load supporting operational signals.");
  const signals = new Map((signalsResult.data ?? []).map((row) => [row.id, row]));

  let hypotheses: ConstraintHypothesisView[] = rows.map((row) => {
    const scoreComponents = row.score_components ?? {};
    const linkedSignals = linkRows.flatMap((link): HypothesisSignalView[] => {
      if (link.hypothesis_id !== row.id) return [];
      const signal = signals.get(link.signal_id);
      if (!signal) return [];
      return [{ id: signal.id, role: link.evidence_role, rationale: link.rationale, relevanceScore: asNumber(link.relevance_score),
        title: signal.title, summary: signal.business_summary, severity: signal.severity, confidence: signal.confidence,
        status: signal.status, lastObservedAt: signal.last_observed_at, consecutivePeriods: signal.consecutive_periods }];
    });
    const evidence = ((evidenceResult.data ?? []) as Array<{ id: string; hypothesis_id: string; evidence_kind: HypothesisEvidenceView["kind"]; source_type: string; note: string; verification_state: HypothesisEvidenceView["verificationState"]; created_at: string }>)
      .filter((item) => item.hypothesis_id === row.id).map((item) => ({ id: item.id, kind: item.evidence_kind, sourceType: item.source_type, note: item.note, verificationState: item.verification_state, createdAt: item.created_at }));
    const events = ((eventsResult.data ?? []) as Array<{ id: string; hypothesis_id: string; event_type: string; summary: string; occurred_at: string }>)
      .filter((item) => item.hypothesis_id === row.id).map((item): HypothesisEventView => ({ id: item.id, type: item.event_type, summary: item.summary, occurredAt: item.occurred_at }));
    return {
      id: row.id, organizationId: row.organization_id, organizationName: organizationNames.get(row.organization_id) ?? "Client organization",
      title: row.title, summary: row.summary, hypothesisType: row.hypothesis_type, status: row.status, confidence: row.confidence,
      confidenceScore: asNumber(row.confidence_score),
      severity: linkedSignals.map((item) => item.severity).toSorted((a, b) => ["info","low","medium","high","critical"].indexOf(b) - ["info","low","medium","high","critical"].indexOf(a))[0] ?? "info",
      persistencePeriods: Math.max(0, ...linkedSignals.map((item) => item.consecutivePeriods)),
      scoreComponents, operationalAreaId: row.operational_area_id,
      operationalAreaName: row.operational_area_id ? areas.get(row.operational_area_id) ?? null : null,
      processId: row.process_id, processName: row.process_id ? processes.get(row.process_id) ?? null : null,
      stepId: row.step_id, stepName: row.step_id ? steps.get(row.step_id) ?? null : null,
      systemId: row.system_id, systemName: row.system_id ? systems.get(row.system_id) ?? null : null,
      windowStart: row.current_window_start, windowEnd: row.current_window_end, unknowns: row.unknowns ?? [], investigationSuggestions: row.investigation_suggestions ?? [],
      analystNotes: row.analyst_notes, linkedConstraintId: row.linked_constraint_id,
      linkedConstraintName: row.linked_constraint_id ? constraints.get(row.linked_constraint_id) ?? null : null,
      opportunityId: row.opportunity_id, opportunityName: row.opportunity_id ? opportunities.get(row.opportunity_id) ?? null : null,
      lastEvaluatedAt: row.last_evaluated_at, supportingSignals: linkedSignals.filter((item) => item.role === "supporting"),
      counterSignals: linkedSignals.filter((item) => item.role === "counterevidence"), evidence, events,
      economicContextPresent: asNumber(scoreComponents.economicRelevance) > 0,
    };
  });
  if (filters.economic === "present") hypotheses = hypotheses.filter((item) => item.economicContextPresent);
  if (filters.economic === "absent") hypotheses = hypotheses.filter((item) => !item.economicContextPresent);
  if (filters.severity) hypotheses = hypotheses.filter((item) => item.severity === filters.severity);

  return {
    hypotheses,
    organizations,
    selectedOrganizationId,
    constraints: ((availableConstraintsResult.data ?? []) as Array<{ id: string; issue_description: string }>).map((item) => ({ id: item.id, name: item.issue_description })),
    editable: true,
  };
}
