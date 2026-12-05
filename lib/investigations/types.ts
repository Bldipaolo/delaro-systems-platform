export type InvestigationStatus = "open" | "gathering_evidence" | "analyzing" | "ready_for_recommendation" | "closed" | "rejected_no_action";
export type QuestionStatus = "open" | "answered" | "not_available" | "not_relevant";
export type CausalConfidence = "low" | "moderate" | "high";
export type MechanismStatus = "candidate" | "investigating" | "supported" | "rejected";
export type RecommendationStatus = "draft" | "under_review" | "recommended" | "rejected" | "deferred" | "approved_for_architecture";
export type OptionStatus = "draft" | "under_review" | "viable" | "rejected";
export type TradeoffRating = "unknown" | "low" | "medium" | "high";

export type InvestigationEvidenceView = {
  id: string;
  statementType: "observed_fact" | "inference" | "human_conclusion";
  role: "supporting" | "counterevidence" | "context";
  sourceType: string;
  statement: string;
  verificationState: "observed" | "verified" | "disputed";
  observedAt: string | null;
  createdAt: string;
};

export type InvestigationQuestionView = {
  id: string;
  question: string;
  rationale: string | null;
  evidenceNeeded: string | null;
  status: QuestionStatus;
  answer: string | null;
  confidence: CausalConfidence | null;
};

export type EvidenceRequestView = { id: string; title: string; description: string; category: string; status: string; clientVisible: boolean };

export type CausalMechanismView = {
  id: string;
  title: string;
  description: string;
  status: MechanismStatus;
  confidence: CausalConfidence;
  analystNotes: string | null;
  evidence: Array<{ evidenceId: string; role: "supporting" | "counterevidence" | "context"; rationale: string }>;
};

export type InterventionOptionView = {
  id: string;
  category: string;
  title: string;
  description: string;
  status: OptionStatus;
  expectedOutcome: string | null;
  expectedImpact: TradeoffRating;
  expectedImpactBasis: string | null;
  simplestReliableRationale: string | null;
  costAmount: number | null;
  costCurrency: string | null;
  costEvidenceState: string;
  evaluations: Array<{ dimension: string; rating: TradeoffRating; rationale: string }>;
};

export type RecommendationView = {
  id: string;
  selectedOptionId: string | null;
  selectedOptionTitle: string | null;
  status: RecommendationStatus;
  rationale: string | null;
  simplestReliableRationale: string | null;
  expectedOutcome: string | null;
  risks: string[];
  assumptions: string[];
  economicContext: string | null;
  measurementPlans: Array<{ id: string; metricName: string; unit: string; baseline: number | null; target: number | null; window: string; dataSource: string; verificationMethod: string }>;
  alternatives: Array<{ optionId: string; optionTitle: string; rationale: string }>;
  reviewedAt: string | null;
};

export type InvestigationView = {
  id: string;
  organizationId: string;
  organizationName: string;
  constraintId: string;
  constraintName: string;
  status: InvestigationStatus;
  objective: string;
  ownerName: string;
  processName: string;
  stepName: string | null;
  systemName: string | null;
  knownFacts: string[];
  unknowns: string[];
  analystConclusion: string | null;
  closureReason: string | null;
  updatedAt: string;
  openQuestionCount: number;
  evidenceCompleteness: "low" | "moderate" | "high";
  confidence: CausalConfidence;
  questions: InvestigationQuestionView[];
  evidenceRequests: EvidenceRequestView[];
  evidence: InvestigationEvidenceView[];
  mechanisms: CausalMechanismView[];
  options: InterventionOptionView[];
  recommendation: RecommendationView | null;
  events: Array<{ id: string; type: string; summary: string; createdAt: string }>;
  demo?: boolean;
};

export type InvestigationWorkspace = {
  organizations: Array<{ id: string; name: string }>;
  selectedOrganizationId: string;
  investigations: InvestigationView[];
  eligibleConstraints: Array<{ id: string; name: string; processName: string }>;
  editable: boolean;
};
