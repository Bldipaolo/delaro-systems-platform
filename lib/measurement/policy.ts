import type { ObservationClassification, ProvenancePolicy } from "./types.ts";

export type EligibilityInput = {
  policy: ProvenancePolicy;
  classification: ObservationClassification;
  provenanceValidated?: boolean;
  specificationMatches?: boolean;
  definitionVersionMatches?: boolean;
};

/** Shared policy semantics; database queries remain the authoritative enforcement layer. */
export function isObservationEligible(input: EligibilityInput) {
  if (input.policy === "legacy_compatible") {
    return input.classification === "representative" || input.classification === "unclassified";
  }
  return input.classification === "representative"
    && input.provenanceValidated === true
    && input.specificationMatches === true
    && input.definitionVersionMatches === true;
}

export function baselineEvidenceState(eligibleCount: number, requiredCount: number) {
  if (!Number.isInteger(requiredCount) || requiredCount < 2) throw new Error("A baseline policy must require at least two samples.");
  return eligibleCount >= requiredCount ? "candidate_available" as const : "insufficient_representative_evidence" as const;
}
