import type { HypothesisScore, HypothesisScoreInput, ScoredSignalEvidence } from "./types.ts";

const severityWeight = { info: 0, low: 1, medium: 2, high: 4, critical: 5 } as const;
const confidenceWeight = { low: 0.5, medium: 1, high: 1.5 } as const;
const clamp01 = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
const round = (value: number) => Math.round(value * 100) / 100;

function evidenceStrength(signals: ScoredSignalEvidence[]) {
  return Math.min(30, signals.reduce((total, signal) => total
    + severityWeight[signal.severity] * confidenceWeight[signal.confidence]
    + Math.min(3, Math.max(0, signal.consecutivePeriods - 1)), 0));
}

function crossMetricAgreement(signals: ScoredSignalEvidence[]) {
  const dimensions = new Set(signals.flatMap((signal) => [signal.metricId ? `metric:${signal.metricId}` : null,
    signal.workflowId ? `workflow:${signal.workflowId}` : null].filter((value): value is string => Boolean(value))));
  return Math.min(15, Math.max(0, dimensions.size - 1) * 5);
}

export function scoreConstraintHypothesis(input: HypothesisScoreInput): HypothesisScore {
  const components = {
    evidenceStrength: round(evidenceStrength(input.supportingSignals)),
    processConcentration: round(clamp01(input.processConcentration) * 20),
    crossMetricAgreement: round(crossMetricAgreement(input.supportingSignals)),
    sourceTrust: round(clamp01(input.sourceTrust) * 15),
    mappingQuality: round(clamp01(input.mappingQuality) * 10),
    recurrence: round(clamp01(input.recurrence) * 5),
    economicRelevance: input.economicContextPresent ? 5 : 0,
    counterevidenceDeduction: round(Math.min(30, input.counterevidenceStrengths.reduce((sum, value) => sum + clamp01(value) * 10, 0))),
    unknownsDeduction: round(Math.min(10, Math.max(0, input.unknownCount) * 2)),
  };
  const positive = components.evidenceStrength + components.processConcentration + components.crossMetricAgreement
    + components.sourceTrust + components.mappingQuality + components.recurrence + components.economicRelevance;
  const total = round(Math.min(100, Math.max(0, positive - components.counterevidenceDeduction - components.unknownsDeduction)));
  const hasIndependentSupport = input.supportingSignals.length >= 2 && components.crossMetricAgreement > 0;
  const strongCounterevidence = input.counterevidenceStrengths.some((strength) => strength >= 0.8);
  const confidence = total >= 70 && hasIndependentSupport && input.sourceTrust >= 0.8 && input.mappingQuality >= 0.75 && !strongCounterevidence
    ? "high" : total >= 40 ? "moderate" : "low";
  const rationale = [
    `${input.supportingSignals.length} supporting signal${input.supportingSignals.length === 1 ? "" : "s"}`,
    hasIndependentSupport ? "Evidence spans more than one mapped metric or workflow" : "Independent evidence is limited",
    `${Math.round(clamp01(input.processConcentration) * 100)}% process concentration`,
    `${Math.round(clamp01(input.sourceTrust) * 100)}% source trust`,
    input.counterevidenceStrengths.length ? `${input.counterevidenceStrengths.length} counterevidence item${input.counterevidenceStrengths.length === 1 ? "" : "s"} reduced confidence` : "No recorded counterevidence",
    input.economicContextPresent ? "Associated verified economic context is present; no loss is inferred" : "No verified economic context",
  ];
  return { total, confidence, components, rationale };
}
