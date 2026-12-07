# First live measurement pilot acceptance record

Updated 6 December 2026.

## Outcome

The selected pilot is **Test Email Agent** for **Atlantic Operations Group**. Real business-duration instrumentation is now published on n8n workflow `3oa8wXNd6cJSD79V` (`BCPA Email Agent - Stage 5 Production Hardening`) as version **Live measurement pilot instrumentation**.

The implementation is production-deployed and the workflow is active. No representative workflow execution occurred after publication during this acceptance run, so the result is:

> **Instrumentation is live; source-freshness acceptance and the baseline remain pending the first representative activity.**

This is not yet Outcome A (verified baseline) or the full Outcome B (instrumentation plus a fresh source). No baseline, anomaly, constraint, recommendation, incident, operational result, or economic result was fabricated.

## Metric definition

| Field | Implemented definition |
| --- | --- |
| Metric | Email processing duration |
| Start boundary | The UTC timestamp captured when `Normalize Incoming Email` begins immediately after the Gmail trigger. |
| Completion boundary | The UTC timestamp captured by `Report Metric to Delaro` after `Create Gmail Draft for Human Review`, `Save Validated Draft Audit`, and the successful execution report have completed. |
| Meaning | Elapsed successful processing time from normalized inbox input to completed Gmail draft plus persisted audit. It is not generic n8n runtime. |
| Canonical unit | Seconds. |
| Aggregation per report | One completed execution, `individual completed processing duration`, sample size 1. |
| Failure behavior | Failed, aborted, handoff, non-draftable, and validation-failure paths do not emit a successful processing-duration observation. Failure telemetry remains separate. |
| Controlled-test rule | Subjects beginning `[DELARO CONTROLLED TEST]` are classified `controlled_internal`; all other successful executions are classified `representative`. Neither controlled nor synthetic observations may be verified. |
| Data minimization | The measurement payload contains timestamps, duration, workflow/execution identity, version, classification, and provenance only. It does not send email bodies, attachments, addresses, generated replies, or credentials. |

## Instrumentation change

The existing Stage 4A/4C authenticated measurement endpoint remains in use; no parallel ingestion system was added.

1. `Normalize Incoming Email` records `processingStartedAt` in UTC.
2. The successful path remains `Create Gmail Draft for Human Review → Save Validated Draft Audit → Report to Delaro → Report Metric to Delaro`.
3. `Report Metric to Delaro` calculates seconds from the explicit start timestamp to its current UTC completion timestamp.
4. The payload reports workflow version `stage-5-production-hardening-2026-12-06`, execution ID, explicit boundaries, and duration basis `n8n_trigger_to_gmail_draft_audit_complete`.
5. Event identity is deterministically `${executionId}-email-processing-duration`, preserving the existing idempotency model.
6. The workflow was published in n8n as **Live measurement pilot instrumentation** on 6 December 2026 ET.

## Production observation state

Read directly from the connected Supabase project after the n8n publication:

| Evidence | Actual result |
| --- | --- |
| Representative observations | **0** |
| Controlled internal observations | **0** |
| Synthetic connectivity observations | **12** retained, explicitly classified `synthetic_connectivity` |
| Verified observations | **0** |
| Latest stored observation | 30 November 2026 at 16:07:47 UTC |
| Source status | `stale` |
| Source last record | 30 November 2026 at 16:07:46 UTC |
| Source health summary | No recent measurement has been received |
| Baseline | Not created; insufficient representative data |
| Baseline window / sample period | Not selected |
| Reconciliation | Not yet possible because no post-instrumentation representative observation exists |

The 12 historical one-second values remain intact as transport-test evidence. They are excluded from analytical time series, baseline statistics, source-freshness recovery, Stage 5 evaluation, and verification eligibility.

## Acceptance classification

| Capability | Classification | Actual test method | Outcome |
| --- | --- | --- | --- |
| Workflow registration and scoped reporting | Live production accepted | Existing Atlantic registration and workflow-scoped credentials inspected; prior authenticated execution telemetry remains present. | Tenant-scoped workflow transport remains live. |
| Real metric definition and payload | Integration tested | Unit and SQL tests validate explicit boundaries, unit, event identity, classification, payload digest, timestamp ordering, and maximum duration. | Real duration semantics are enforced before storage. |
| n8n instrumentation | Live production accepted for deployment | Inspected the live workflow, added the start timestamp, replaced the static metric body, and visibly confirmed n8n `Workflow published`. | Production trigger is active with the real-duration reporter. |
| Synthetic/history preservation | Integration tested | Migration reclassified only the 12 known connectivity records by organization, metric, aggregation, and provenance. SQL and loader tests exclude them from analytics and verification. | Historical transport evidence is preserved without contaminating business measurement. |
| Idempotency | Integration tested | Repeated execution/metric event identity is asserted to return the existing observation rather than insert another. | Retries do not increase baseline sample count. |
| Failed and partial executions | Integration tested | Workflow topology inspection and ingestion tests confirm the reporter is on the completed-success path only. | No fake completed duration is emitted for failure/abort paths. |
| Source freshness | Not yet live accepted | Queried production after publication. Source remains `stale`; no representative record has arrived. | Awaiting a genuine successful email execution. |
| Controlled internal observation | Not tested | No controlled email was sent and no manual execution was forced. | No controlled test was manufactured. |
| Real representative observation | Not yet live accepted | Queried production after publication: representative count is 0. | First real record is pending. |
| Real baseline | Not yet live accepted | No representative sample exists, so no candidate or verified baseline was created. | Insufficient real data for verified baseline. |
| Stage 5A signal | Integration tested; not yet live accepted | Regression suites pass; production has no eligible representative observations or verified baseline. | **No real signal crossed configured thresholds.** |
| Stage 5B constraint | Integration tested; not yet live accepted | Regression suites pass; no eligible real signal cluster exists. | **No real constraint candidate was eligible.** |
| Stage 5C investigation/recommendation | Integration tested; not yet live accepted | Regression suites pass; no human-confirmed real constraint exists. | No production investigation or recommendation was eligible. |
| Stage 6A incident | Integration tested; not yet live accepted | Regression suites pass; no real incident-worthy condition exists. | **No production incident was eligible.** |
| Improvement / result / economic value | Not yet live accepted | No baseline, approved intervention, or verified result exists. | No implementation outcome or ROI is claimed. |

## Database and application controls

- Migration `live_measurement_provenance` is applied to production.
- Business-duration observations require complete UTC boundaries, completion after start, and a duration of no more than six hours.
- The reported value must match the timestamp delta within a narrow tolerance.
- The measured timestamp must match completion time and the event ID must match the workflow execution.
- Provenance fields are immutable after insertion.
- `synthetic_connectivity` and `controlled_internal` observations cannot be verified at either the action or database layer.
- Only representative/unclassified observations can refresh measurement-source health.
- Internal analytics labels and separates representative, controlled, connectivity, and unclassified observations.
- Robust descriptive statistics support count, min, max, median, p75, p90, IQR, and MAD, but never auto-verify a baseline.

## Verification executed

- `npm test`: 121 passed, 0 failed.
- `npm run typecheck`: passed.
- `vercel build --prod`: passed using the linked production environment without printing secrets.
- Live SQL rollback suites passed for Stage 4A, 4B, all Stage 4C suites, Stage 5A, 5B, 5C, and Stage 6A lifecycle, recovery, alerting, and post-incident learning.
- `stage4a_live_measurement_pilot.sql` passed provenance, synthetic exclusion, idempotency, timestamp validation, source-freshness, and verification-guard assertions.
- Production deployment `dpl_Pc8VzTDBLAQewgcfKsLX4V4vNT6K` reached Ready for application commit `5d85eeb` and is aliased to `https://delaro-systems-platform.vercel.app`.

## Next acceptance action

Allow the published workflow to process normal representative email activity. After a sufficient and representative window exists:

1. Reconcile execution ID, start, completion, and calculated duration against n8n for a sample.
2. Review count, median, min, max, p75, p90, IQR, and MAD without silently removing outliers.
3. Select and document a baseline window that does not mix materially different workflow versions.
4. Attach reviewed evidence and have an authorized Delaro reviewer verify the baseline through the existing measurement system.
5. Re-evaluate Stage 5A with normal source-freshness, reference-sample, current-sample, threshold, and persistence controls; do not lower thresholds to force a signal.

Stage 6B remains out of scope until this evidence milestone is genuinely reached or an explicit operating decision is made.
