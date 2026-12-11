export function operationStatus(input: {
  incident: boolean; signal: boolean; connection: string; failed: boolean;
  investigating?: boolean; implementing?: boolean; measuring?: boolean;
  source?: string | null; baseline?: boolean; verifiedPerformance?: boolean;
}) {
  if (input.incident || input.signal || input.failed || input.connection === "degraded") return "Needs attention";
  if (input.connection !== "connected" || ["stale","disabled","failed","authentication_required","degraded"].includes(input.source ?? "")) return "Data unavailable";
  if (input.investigating) return "Under investigation";
  if (input.measuring) return "Measuring result";
  if (input.implementing) return "Improvement in progress";
  if (input.source === "healthy" && input.baseline === false) return "Establishing baseline";
  if (input.source === "healthy" && input.baseline && input.verifiedPerformance) return "Healthy";
  return "Monitoring";
}
