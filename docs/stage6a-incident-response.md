# Stage 6A incident response

Stage 6A turns a meaningful operational condition into a governed response record:

`Signal → Incident → Owner → Acknowledgement → Investigation → Mitigation → Recovery → Resolution → Review`

## Boundaries

- Signals detect and preserve operational evidence. Incidents coordinate the response.
- Human review is the default creation path. Narrow signal-assisted opening remains an explicit internal action.
- Automation may record recovery and, under an approved policy, move an incident to Monitoring or Resolved. It cannot close, publish, approve, or execute remediation.
- Client surfaces read only `client_incidents` and `client_incident_updates`. Diagnostics, notes, causal uncertainty, alert audits, reviews, and runbooks remain internal.
- Significant incidents require a completed human-attributed review before Closed.

## Deduplication and recurrence

Signal-assisted incidents derive a tenant-scoped stable identity from organization, category, signal entity type, and related entity. A partial unique index permits one active incident for that identity. Repeated evidence links to that incident. If an explicit response policy defines a recurrence window, the same condition may reopen a recently resolved record; otherwise a new reviewed incident is required.

## Alert delivery

Incident events create deduplicated alert records. In-app alerts are immediately available. Email alerts are claimed with row locks and bounded retry, delivered through a server-only adapter, and recorded in a credential-free delivery audit. Provider credentials live only in Vercel environment variables.

Required optional email variables:

```text
RESEND_API_KEY
INCIDENT_ALERT_FROM_EMAIL
```

Without both values, email alerts defer safely. Slack, Teams, SMS, and client-system actions are not implemented.

The current Vercel Hobby deployment invokes the alert cycle daily at 06:20 UTC. Configured five-minute acknowledgement rules are evaluated when the cycle runs; rapid escalation requires a higher-frequency authenticated scheduler or a plan upgrade.

## Runbook safety

Runbook steps are labeled `informational`, `manual_action`, `approval_required`, or `future_automatable`. They are instructions only. The platform has no runbook execution endpoint, and common embedded-secret forms are rejected at the database boundary.

## Acceptance truth

All Stage 5 regression and Stage 6A rollback SQL suites passed against the live Supabase project. Fixtures were rolled back, and alert tests sent no external message. Production contained no eligible signal or incident during acceptance, so no real incident lifecycle is claimed.
