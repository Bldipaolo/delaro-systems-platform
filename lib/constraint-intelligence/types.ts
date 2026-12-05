import type { SignalSeverity } from "@/lib/operational-intelligence/types";

export type HypothesisConfidence = "low" | "moderate" | "high";
export type HypothesisStatus = "candidate" | "investigating" | "supported" | "confirmed" | "rejected";
export type EvidenceRole = "supporting" | "counterevidence" | "context";

export type ScoredSignalEvidence = {
  id: string;
  severity: SignalSeverity;
  confidence: "low" | "medium" | "high";
  consecutivePeriods: number;
  sourceTrusted: boolean;
  metricId?: string | null;
  workflowId?: string | null;
};

export type HypothesisScoreInput = {
  supportingSignals: ScoredSignalEvidence[];
  counterevidenceStrengths: number[];
  processConcentration: number;
  mappingQuality: number;
  sourceTrust: number;
  recurrence: number;
  economicContextPresent: boolean;
  unknownCount: number;
};

export type HypothesisScore = {
  total: number;
  confidence: HypothesisConfidence;
  components: {
    evidenceStrength: number;
    processConcentration: number;
    crossMetricAgreement: number;
    sourceTrust: number;
    mappingQuality: number;
    recurrence: number;
    economicRelevance: number;
    counterevidenceDeduction: number;
    unknownsDeduction: number;
  };
  rationale: string[];
};

export type SynthesisSignal = ScoredSignalEvidence & {
  organizationId: string;
  title: string;
  signalType: string;
  dimensionName: string;
  status: "active" | "acknowledged";
  processId: string;
  processName: string;
  operationalAreaId: string | null;
  stepId: string | null;
  stepName: string | null;
  systemId: string | null;
  systemName: string | null;
  currentWindowStart: string | null;
  currentWindowEnd: string;
  economicContextPresent: boolean;
};

export type SynthesisCounterevidence = {
  evaluationId: string;
  processId: string;
  entityType: "metric" | "workflow" | "measurement_source";
  entityId: string;
  entityName: string;
  strength: number;
  rationale: string;
};

export type ConstraintCandidateDraft = {
  organizationId: string;
  clusterKey: string;
  patternDimensions: {
    version: 2;
    stepId: string | null;
    systemId: string | null;
    signalFamily: string;
  };
  title: string;
  summary: string;
  hypothesisType: "operational" | "technical" | "human_capacity" | "information_flow" | "decision";
  operationalAreaId: string | null;
  processId: string;
  stepId: string | null;
  systemId: string | null;
  windowStart: string;
  windowEnd: string;
  supportingSignals: SynthesisSignal[];
  counterevidence: SynthesisCounterevidence[];
  unknowns: string[];
  investigationSuggestions: string[];
  score: HypothesisScore;
};
