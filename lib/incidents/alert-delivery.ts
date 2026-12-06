import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { deliverIncidentEmail, type ClaimedIncidentEmail, type IncidentEmailOutcome } from "@/lib/incidents/email-adapter";

export async function runIncidentAlertCycle(
  deliver: (alert: ClaimedIncidentEmail) => Promise<IncidentEmailOutcome> = deliverIncidentEmail,
  maximumAlerts = 20,
) {
  const client = createAdminClient();
  const escalation = await client.rpc("queue_due_incident_escalations");
  if (escalation.error) throw new Error(`Unable to queue incident escalations: ${escalation.error.code ?? "unknown"}`);
  const release = await client.rpc("release_due_incident_alerts");
  if (release.error) throw new Error(`Unable to release incident alerts: ${release.error.code ?? "unknown"}`);
  const { data, error } = await client.rpc("claim_due_incident_email_alerts", { maximum_alerts: maximumAlerts });
  if (error) throw new Error(`Unable to claim incident alerts: ${error.code ?? "unknown"}`);
  const claims = (data ?? []) as ClaimedIncidentEmail[];
  const outcomes: Array<{ alertId: string; outcome: IncidentEmailOutcome["outcome"] }> = [];
  for (const claim of claims) {
    const outcome = await deliver(claim);
    const completion = await client.rpc("record_incident_alert_delivery", {
      target_alert_id: claim.alert_id,
      target_outcome: outcome.outcome,
      target_provider: outcome.provider,
      target_provider_reference: outcome.providerReference ?? null,
      target_error_code: outcome.errorCode ?? null,
      target_error_summary: outcome.errorSummary ?? null,
    });
    if (completion.error) throw new Error(`Unable to record incident alert delivery: ${completion.error.code ?? "unknown"}`);
    outcomes.push({ alertId: claim.alert_id, outcome: outcome.outcome });
  }
  return outcomes;
}
