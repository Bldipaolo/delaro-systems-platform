export type ClaimedIncidentEmail = {
  alert_id: string;
  organization_id: string;
  recipient_email: string;
  subject: string;
  message: string;
  attempt: number;
};

export type IncidentEmailOutcome = {
  outcome: "delivered" | "failed" | "deferred" | "suppressed";
  provider: string;
  providerReference?: string | null;
  errorCode?: string | null;
  errorSummary?: string | null;
};

export function sanitizeAlertDeliveryError(value: unknown) {
  const message = value instanceof Error ? value.message : "Email delivery failed.";
  return message
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, "Bearer [redacted]")
    .replace(/([?&](?:api_key|token|secret)=)[^&\s]+/gi, "$1[redacted]")
    .slice(0, 900);
}

export function alertEmailConfiguration() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.INCIDENT_ALERT_FROM_EMAIL;
  if (!apiKey || !from) return null;
  return { apiKey, from };
}

export async function deliverIncidentEmail(
  alert: ClaimedIncidentEmail,
  request: typeof fetch = fetch,
): Promise<IncidentEmailOutcome> {
  const configuration = alertEmailConfiguration();
  if (!configuration) {
    return {
      outcome: "deferred",
      provider: "resend",
      errorCode: "ADAPTER_NOT_CONFIGURED",
      errorSummary: "Incident email delivery is not configured.",
    };
  }
  try {
    const response = await request("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${configuration.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `incident-alert/${alert.alert_id}`,
      },
      body: JSON.stringify({
        from: configuration.from,
        to: [alert.recipient_email],
        subject: alert.subject,
        text: `${alert.message}\n\nOpen Delaro: https://delaro-systems-platform.vercel.app/incidents`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const payload = await response.json().catch(() => null) as { id?: string; message?: string; name?: string } | null;
    if (!response.ok) {
      return {
        outcome: "failed",
        provider: "resend",
        errorCode: payload?.name?.slice(0, 120) ?? `HTTP_${response.status}`,
        errorSummary: sanitizeAlertDeliveryError(payload?.message ?? `Provider returned HTTP ${response.status}.`),
      };
    }
    if (typeof payload?.id !== "string" || !payload.id.trim()) {
      return { outcome: "failed", provider: "resend", errorCode: "MISSING_REFERENCE",
        errorSummary: "Provider returned no message identifier." };
    }
    return { outcome: "delivered", provider: "resend", providerReference: payload.id.slice(0, 500) };
  } catch (error) {
    return {
      outcome: "failed",
      provider: "resend",
      errorCode: error instanceof DOMException && error.name === "TimeoutError" ? "TIMEOUT" : "PROVIDER_ERROR",
      errorSummary: sanitizeAlertDeliveryError(error),
    };
  }
}
