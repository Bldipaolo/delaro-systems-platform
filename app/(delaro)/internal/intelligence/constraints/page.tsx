import { ConstraintIntelligenceWorkspace } from "@/components/intelligence/constraint-workspace";
import { InternalPage } from "@/components/internal/methodology";
import { getConstraintIntelligenceWorkspace } from "@/lib/data/constraint-intelligence";
import type { HypothesisConfidence, HypothesisStatus } from "@/lib/constraint-intelligence/types";
import type { ConstraintIntelligenceFilters } from "@/lib/constraint-intelligence/view-types";
import type { SignalSeverity } from "@/lib/operational-intelligence/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
const confidenceValues: HypothesisConfidence[] = ["low", "moderate", "high"];
const statusValues: HypothesisStatus[] = ["candidate", "investigating", "supported", "confirmed", "rejected"];
const severityValues: SignalSeverity[] = ["info", "low", "medium", "high", "critical"];

export default async function ConstraintIntelligencePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const confidence = first(params.confidence);
  const status = first(params.status);
  const severity = first(params.severity);
  const economic = first(params.economic);
  const filters: ConstraintIntelligenceFilters = {
    organizationId: first(params.organization),
    areaId: first(params.areaId),
    confidence: confidenceValues.includes(confidence as HypothesisConfidence) ? confidence as HypothesisConfidence : undefined,
    status: statusValues.includes(status as HypothesisStatus) ? status as HypothesisStatus : undefined,
    severity: severityValues.includes(severity as SignalSeverity) ? severity as SignalSeverity : undefined,
    economic: economic === "present" || economic === "absent" ? economic : undefined,
  };
  const workspace = await getConstraintIntelligenceWorkspace(filters);
  return <InternalPage
    stage="Diagnose / constraint intelligence"
    title="Constraint intelligence"
    description="Review patterns that may indicate operating friction. Evidence can support investigation; only a Delaro reviewer can confirm a constraint."
    demo={workspace.hypotheses.some((item) => item.demo)}
  >
    <ConstraintIntelligenceWorkspace workspace={workspace} filters={filters} selectedId={first(params.id)}/>
  </InternalPage>;
}
