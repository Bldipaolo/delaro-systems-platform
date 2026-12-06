# First live pilot acceptance record

Updated 6 December 2026.

## Outcome

The selected pilot is **Test Email Agent** for **Atlantic Operations Group**. It is the safest existing real workflow because it already reports authenticated execution telemetry, has a clear email-processing boundary, and is linked to an `Email processing duration` metric without requiring access to customer message content.

This pilot has proved the live workflow-monitoring transport. It has **not** yet proved a real business-measurement baseline or the downstream signal-to-improvement lifecycle. The existing metric observations are explicitly labeled synthetic connectivity checks and are not treated as production measurements.

## Acceptance classification

| Capability | Classification | Actual evidence | Outcome |
| --- | --- | --- | --- |
| Workflow registration and scoped reporting | Live production accepted | Test Email Agent is registered to Atlantic Operations Group and uses the existing authenticated Stage 3A ingestion path. | Connected workflow record exists. |
| Workflow execution telemetry | Live production accepted | 34 authenticated execution records: 32 successful and 2 failed. Latest received 30 November 2026 at 16:07:45 UTC. | Monitoring transport and tenant attribution are live. |
| Failure reporting | Controlled internal accepted | The two failed records came from the previously documented controlled failure harness and error reporter. | Failure transport is accepted; this is not evidence that the email agent failed in normal business operation. |
| Measurement source | Live production accepted for transport only | The n8n push source exists and is linked to the workflow. Its current health is `stale`, with the last record received 30 November 2026. | Source registration and provenance exist; freshness is not pilot-ready. |
| Metric mapping | Integration tested | `Execution duration` maps the latest workflow execution into the `Email processing duration` metric. | Mapping exists, but the retained observations do not contain real business duration evidence. |
| Real metric observations | Not yet live accepted | 12 observations exist, but every record is marked `synthetic connectivity check` and references the Stage 4A connectivity check. All are submitted, unverified, and client-private. | Real measurement count: **0**. Synthetic measurement count: **12**. |
| Real baseline | Not yet live accepted | No verified baseline exists for the selected metric. | No baseline value, real measurement window, real sample size, or confidence state can be reported. |
| Signal detection | Integration tested; not yet live accepted | Stage 5A regression tests pass. Production currently contains no signal for this pilot. | **No real signal crossed configured thresholds during the pilot window.** |
| Constraint synthesis | Integration tested; not yet live accepted | Stage 5B regression tests pass. Production contains no eligible signal cluster. | **No real constraint candidate was eligible.** |
| Investigation and recommendation | Integration tested; not yet live accepted | Stage 5C regression tests pass. No human-confirmed real constraint exists. | No production investigation or recommendation was eligible. |
| Incident response | Integration tested; not yet live accepted | Stage 6A lifecycle, recovery, alerting, and learning suites pass. Production contains no eligible incident. | **No production incident was eligible.** |
| Improvement / implementation | Not yet live accepted | There is no evidence-backed pilot recommendation or approval to implement. | No change was forced for acceptance. |
| Post-implementation result | Not yet live accepted | No approved pilot intervention and no real baseline exist. | No measured operational result exists. |
| Economic result | Not yet live accepted | No verified operational result supports a financial claim. | No ROI or realized value is reported. |

## Measurement definition required for the next run

| Field | Required pilot definition |
| --- | --- |
| Metric | Email processing duration |
| Definition | Elapsed time from the agreed business input boundary to the final successful email-processing action. |
| Data source | Test Email Agent n8n execution data with explicit start and end timestamps or a trustworthy duration field. |
| Aggregation | Median duration, with count and distribution retained so outliers do not distort the baseline. |
| Desired direction | Decrease. |
| Baseline window | To be selected only after enough real records arrive; no window is asserted yet. |
| Sample size | 0 real measurements today; a minimum must be agreed before verification. |
| Trust state | Pending real source evidence and human verification. |

## Required live observation path

The target path is:

`Business email event → Test Email Agent → authenticated Delaro execution report → n8n measurement source → metric mapping → submitted observation → evidence review → verified observation → verified baseline comparison`

Today the execution-report segment is live. The retained observation segment contains only synthetic connectivity values, so the path stops before a credible baseline comparison.

## Security and governance evidence

- Full Stage 1 and Stage 4–6 SQL regression passed against the connected Supabase project; fixtures rolled back.
- Cross-tenant, suspended-user, client/internal publication, immutable verification, alert deduplication, and service-role boundaries are covered by those suites.
- The `client-documents` bucket is private, limits files to 10 MB, and restricts uploads to PDF, PNG, JPEG, DOCX, and XLSX. Authenticated storage policies cover tenant upload, registered-document download, and Delaro cleanup.
- A real client-only browser session was not available for this run. Client publication is integration tested, but client-only live acceptance remains pending.

## Product changes discovered

1. Update Test Email Agent reporting to send real business-boundary timestamps or a measured duration—not a constant connectivity value.
2. Establish an agreed baseline window, minimum sample size, and reviewer before publishing any result.
3. Restore source freshness and run long enough to collect representative activity.
4. Move incident alert scheduling from the current daily Vercel Hobby cron to Vercel Pro or an authenticated five-minute external scheduler before promising operational escalation.
5. Configure and live-test the approved Resend sender before promising email delivery.
6. Complete a real client-only browser acceptance once a reviewed client-visible production record exists.
7. Define document retention, malware scanning, and deletion procedures before accepting sensitive pilot documents.

## Pilot decision

The platform is **architecturally validated** through the selected workflow and **live accepted for authenticated workflow telemetry**. It is **not yet operationally validated for business measurement** because no real baseline exists. Stage 6B should not begin until the measurement gap above is closed and the real-data pilot has been rerun.
