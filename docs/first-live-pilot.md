# First live measurement pilot acceptance record

The workflow-detail inspection found six eligible measurements, median 20.893 seconds, 38 successful executions and two historical failures. The source was healthy and the organization had zero open incidents or signals. Baseline review remains pending. Processing duration is internal-only.

## Command center attention · December 2026

The client queue uses open published incidents, actionable published signals, unresolved workflow failures, open exceptions and decisions. Workflow-level failure signals take precedence over raw failures for the same workflow. Open workflow incidents take precedence over both. Other signals retain their own entries. A successful terminal report clears older failure warnings, including on paginated detail views. Execution history and reliability counts retain failures. Baseline evidence review stays in the consultant queue.

Atlantic's production observations at inspection comprised 38 successes, two historical failures, six representative timing samples and a healthy source. The latest execution succeeded, with zero open incidents or signals and no verified baseline. Client-role browser acceptance requires an authenticated client session.

On 11 December 2026 the consultant command-center projection returned six representative observations for Test Email Agent, a healthy source and a median of 20.893 seconds. The review threshold is five. Both the pending candidate and verified baseline were absent. The metric is internal-only. The dated acceptance record below describes the earlier four-sample checkpoint.

Updated 10 December 2026.

## Outcome

The selected pilot is **Test Email Agent** for **Atlantic Operations Group**. Real business-duration instrumentation is now published on n8n workflow `3oa8wXNd6cJSD79V` (`BCPA Email Agent - Stage 5 Production Hardening`) as version **Live measurement pilot instrumentation**.

The implementation is production-deployed and the workflow is active. A genuine successful workflow execution occurred after publication and produced the first representative business-duration observation, so the truthful result is Outcome B:

> **Real measurement is live, but the baseline remains pending sufficient representative activity.**

The source is healthy and four observations reconcile to n8n. The versioned specification requires at least five representative samples before a baseline candidate can be generated, so Outcome A has not been reached. No baseline, anomaly, constraint, recommendation, incident, operational result, or economic result was fabricated.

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
5. The current live reporter retains its compatible `${executionId}-email-processing-duration` identity. New specification-based reporters use the generic `${executionId}-${measurementSpecKey}` identity, allowing one execution to report several distinct metrics without collisions.
6. The workflow was published in n8n as **Live measurement pilot instrumentation** on 6 December 2026 ET.

## Production observation state

Read directly from the connected Supabase project after the n8n publication:

| Evidence | Actual result |
| --- | --- |
| Representative observations | **4** |
| Controlled internal observations | **0** |
| Synthetic connectivity observations | **12** retained, explicitly classified `synthetic_connectivity` |
| Verified observations | **0** |
| Representative range | 18.565–24.415 seconds across n8n executions 2153–2156 |
| Trust state | `observed` / `submitted`, internal-only, not verified |
| Source status | `healthy` |
| Source last record | 10 December 2026 at 14:32:48.750 UTC |
| Source health summary | Latest eligible representative measurement received |
| Baseline | Not created; 4 eligible samples remain below the configured minimum of 5 |
| Candidate sample period | 7–10 December 2026 |
| Descriptive statistics | Count 4; median 22.657; min 18.565; max 24.415; p75 23.569; p90 24.0766; IQR 2.4075; MAD 1.194 seconds. Descriptive only—not a baseline. |
| Reconciliation | Executions 2153–2156 succeeded in n8n with total runtimes 20.239s, 26.384s, 25.356s, and 23.688s. Delaro retained the same IDs and exact explicit-boundary deltas of 18.565s, 24.415s, 23.287s, and 22.027s. The shorter values are expected because the metric excludes trigger/reporting overhead. |

The 12 historical one-second values remain intact as transport-test evidence. They are excluded from analytical time series, baseline statistics, source-freshness recovery, Stage 5 evaluation, and verification eligibility.

## Acceptance classification

| Capability | Classification | Actual test method | Outcome |
| --- | --- | --- | --- |
| Workflow registration and scoped reporting | Live production accepted | Existing Atlantic registration and workflow-scoped credentials inspected; prior authenticated execution telemetry remains present. | Tenant-scoped workflow transport remains live. |
| Real metric definition and payload | Integration tested | Unit and SQL tests validate explicit boundaries, unit, event identity, classification, payload digest, timestamp ordering, and maximum duration. | Real duration semantics are enforced before storage. |
| n8n instrumentation | Live production accepted | Inspected the live workflow, added the start timestamp, replaced the static metric body, visibly confirmed n8n `Workflow published`, and observed successful execution 2153 on that published version. | Production trigger and real-duration reporter are active. |
| Synthetic/history preservation | Integration tested | Migration reclassified only the 12 known connectivity records by organization, metric, aggregation, and provenance. SQL and loader tests exclude them from analytics and verification. | Historical transport evidence is preserved without contaminating business measurement. |
| Idempotency | Integration tested | Repeated execution/metric event identity is asserted to return the existing observation rather than insert another. | Retries do not increase baseline sample count. |
| Failed and partial executions | Integration tested | Workflow topology inspection and ingestion tests confirm the reporter is on the completed-success path only. | No fake completed duration is emitted for failure/abort paths. |
| Source freshness | Live production accepted | Production source changed to `healthy` with last record and success at the representative observation time. | Real reporting restored source health without a test substitute. |
| Controlled internal observation | Not tested | No controlled email was sent and no manual execution was forced. | No controlled test was manufactured. |
| Real representative observation | Live production accepted | n8n executions 2153–2156 succeeded and Supabase stored four matching representative observations with explicit boundaries, version, source, and execution identity. | Four real business measurements are live and eligible. |
| n8n-to-Delaro reconciliation | Live production accepted for four samples | Compared n8n executions 2153–2156 and their total runtimes to Delaro execution identities, versions, timestamps, and exact explicit-boundary deltas. | No identity, version, timestamp, or duration transformation error found. |
| Real baseline | Not yet live accepted | Four eligible representative samples exist; the specification requires five before candidate generation. | Insufficient real data for a candidate or verified baseline. |
| Stage 5A signal | Integration tested; not yet live accepted | Regression suites pass; production has four eligible representative observations but no verified baseline or sufficient comparison window. | **No real signal crossed configured thresholds.** |
| Stage 5B constraint | Integration tested; not yet live accepted | Regression suites pass; no eligible real signal cluster exists. | **No real constraint candidate was eligible.** |
| Stage 5C investigation/recommendation | Integration tested; not yet live accepted | Regression suites pass; no human-confirmed real constraint exists. | No production investigation or recommendation was eligible. |
| Stage 6A incident | Integration tested; not yet live accepted | Regression suites pass; no real incident-worthy condition exists. | **No production incident was eligible.** |
| Improvement / result / economic value | Not yet live accepted | No baseline, approved intervention, or verified result exists. | No implementation outcome or ROI is claimed. |

## Database and application controls

- Migrations `live_measurement_provenance`, `measurement_framework_hardening`, `measurement_framework_non_duration_boundaries`, and `measurement_framework_guard_fix` are applied to production.
- Business-duration observations require complete UTC boundaries, completion after start, and a duration of no more than six hours.
- The reported value must match the timestamp delta within a narrow tolerance.
- The measured timestamp must match completion time and the event ID must match the workflow execution.
- Provenance fields are immutable after insertion.
- `synthetic_connectivity` and `controlled_internal` observations cannot be verified at either the action or database layer.
- Strict specifications allow only provenance-validated representative observations to refresh measurement-source health, enter baseline candidates, become verified, or reach Stage 5A. Legacy-compatible metrics intentionally retain representative/unclassified behavior.
- Versioned measurement specifications separate workflow implementation version from measurement-definition version and support duration, count, rate, percentage, currency, quantity, binary, and ratio observations.
- Baseline candidates are descriptive and require at least two samples plus the metric-specific threshold, current eligible evidence, verified published evidence, a healthy configured source, and explicit internal review.
- Audited exclusions preserve the raw observation and require a bounded reason, explanation, reviewer, and timestamp.
- Internal analytics labels and separates representative, controlled, connectivity, and unclassified observations.
- Robust descriptive statistics support count, min, max, median, p75, p90, IQR, and MAD, but never auto-verify a baseline.

## Verification executed

- `npm test`: 125 passed, 0 failed.
- `npm run typecheck`: passed.
- `vercel build --prod`: passed using the linked production environment without printing secrets.
- The new reusable-measurement rollback suite passed strict/legacy eligibility, one-sample rejection, multi-metric identity, generic count compatibility, idempotency, human review, immutable verified baseline, and client/suspended-role isolation.
- Stage 4A ingestion/live-pilot, Stage 4C mapping/source, and Stage 5A regression suites passed after the migrations.
- `stage4a_live_measurement_pilot.sql` passed provenance, synthetic exclusion, idempotency, timestamp validation, source-freshness, and verification-guard assertions.
- Production deployment `dpl_5UxnihKPYAqror5ZNrAusqCysxr8` reached Ready and is aliased to `https://delaro-systems-platform.vercel.app`; the protected production login returned HTTP 200 through authenticated Vercel verification.

## Next acceptance action

Allow the published workflow to continue processing normal representative email activity. One more eligible execution would meet the configured count floor, but count alone does not compel approval. After a sufficient and representative window exists:

1. Continue reconciling execution ID, start, completion, and calculated duration against n8n across more than the first accepted sample.
2. Review count, median, min, max, p75, p90, IQR, and MAD without silently removing outliers.
3. Select and document a baseline window that does not mix materially different workflow versions.
4. Attach reviewed evidence and have an authorized Delaro reviewer verify the baseline through the existing measurement system.
5. Re-evaluate Stage 5A with normal source-freshness, reference-sample, current-sample, threshold, and persistence controls; do not lower thresholds to force a signal.

Stage 6B remains out of scope until this evidence milestone is genuinely reached or an explicit operating decision is made.

## December 12, 2026 · consultant baseline review

Portfolio now surfaces Atlantic's Test Email Agent directly. The acceptance read found eight eligible observations, a 21.486-second median and a healthy source. The five-observation minimum has been met. Review the representative window and evidence in the measurement workbench. Baseline approval is pending.

### Simplified analytics acceptance

The Atlantic Test Email Agent reported 40 successful executions and two historical failures at the redesign check. The source had eight eligible duration measurements with a median of 21.486 seconds. Its baseline was pending. No verified economic realization period supported a financial claim. Overview, Workflows and Impact should therefore show telemetry while withholding savings and financial value. These counts describe the acceptance sample and will change as reports arrive.
