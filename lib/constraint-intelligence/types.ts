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
