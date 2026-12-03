import type { HypothesisConfidence, HypothesisStatus } from "@/lib/constraint-intelligence/types";
import type { SignalSeverity } from "@/lib/operational-intelligence/types";

export type ConstraintIntelligenceFilters = {
  organizationId?: string;
  areaId?: string;
  confidence?: HypothesisConfidence;
  severity?: SignalSeverity;
  status?: HypothesisStatus;
  economic?: "present" | "absent";
};

export type HypothesisSignalView = {
  id: string;
  role: "supporting" | "counterevidence" | "context";
  rationale: string;
  relevanceScore: number;
  title: string;
  summary: string;
  severity: SignalSeverity;
  confidence: "low" | "medium" | "high";
  status: string;
  lastObservedAt: string;
  consecutivePeriods: number;
};

export type HypothesisEvidenceView = {
  id: string;
  kind: "supporting" | "counterevidence" | "unknown" | "investigation";
  sourceType: string;
  note: string;
  verificationState: "observed" | "verified" | "disputed";
  createdAt: string;
};

export type HypothesisEventView = {
  id: string;
  type: string;
  summary: string;
  occurredAt: string;
};

export type ConstraintHypothesisView = {
  id: string;
  organizationId: string;
  organizationName: string;
  title: string;
  summary: string;
  hypothesisType: string;
  status: HypothesisStatus;
  confidence: HypothesisConfidence;
  confidenceScore: number;
  severity: SignalSeverity;
  persistencePeriods: number;
  scoreComponents: Record<string, unknown>;
  operationalAreaId: string | null;
  operationalAreaName: string | null;
  processId: string | null;
  processName: string | null;
  stepId: string | null;
  stepName: string | null;
  systemId: string | null;
  systemName: string | null;
  windowStart: string | null;
  windowEnd: string | null;
  unknowns: string[];
  investigationSuggestions: string[];
  analystNotes: string | null;
  linkedConstraintId: string | null;
  linkedConstraintName: string | null;
  opportunityId: string | null;
  opportunityName: string | null;
  lastEvaluatedAt: string;
  supportingSignals: HypothesisSignalView[];
  counterSignals: HypothesisSignalView[];
  evidence: HypothesisEvidenceView[];
  events: HypothesisEventView[];
  economicContextPresent: boolean;
  demo?: boolean;
};

export type ConstraintIntelligenceWorkspace = {
  hypotheses: ConstraintHypothesisView[];
  organizations: { id: string; name: string }[];
  selectedOrganizationId: string;
  constraints: { id: string; name: string }[];
  editable: boolean;
};
