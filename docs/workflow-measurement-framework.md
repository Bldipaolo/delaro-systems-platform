# Reusable workflow measurement framework

Delaro treats measurement as an evidence chain, not as a dashboard value:

**Workflow → operational metric → explicit definition → provenance → representative observations → reviewed baseline → observed change → operational intelligence → economic value only when justified.**

## Define the metric before instrumenting it

A metric states the unit, improvement direction, process or improvement relationship, and what level of claim it supports: system health, workflow performance, process performance, business outcome, or economic outcome. Workflow speed is not automatically labor savings, customer response time, or revenue.

A versioned measurement specification then records the workflow, source, bounded measurement kind, canonical unit, measurement basis, sample semantics, aggregation, provenance policy, baseline statistic and sufficiency floor, Stage 5 eligibility, and workflow-version behavior. Duration specifications also define explicit start and completion boundaries. Specifications are declarative; they cannot contain executable code.

## Provenance policies

- **Legacy-compatible:** representative and intentionally unclassified observations may enter analytics. Use only where older integrations legitimately lack explicit provenance.
- **Strict production:** only representative observations that match the active specification and definition version and passed ingestion provenance checks may affect source health, baseline candidates, verification, or Stage 5A.

Upgrading to strict mode is deliberate. Establish the definition, configure the reporter, and confirm provenance before enabling it. Historical unclassified records are not relabeled or deleted.

## Observation classifications

- `representative`: normal business activity eligible under the specification policy.
- `controlled_internal`: instrumentation validation retained internally but excluded from business conclusions.
- `synthetic_connectivity`: transport check retained but excluded from business conclusions and source-health recovery.
- `unclassified`: legacy or ambiguous evidence; accepted only where a legacy-compatible policy explicitly permits it.

## Generic n8n reporting

The client owns n8n. Delaro provides a scoped, revocable credential whose hash alone is stored. The reusable reporter posts to `/api/integrations/n8n/measurements` with:

- execution ID and deterministic `<executionId>-<measurementSpecKey>` event identity;
- specification key and measurement-definition version;
- measurement kind, value, canonical unit, timestamp, sample semantics, aggregation, classification, and workflow version;
- explicit start, completion, and measurement basis for duration metrics.

No client n8n login, email body, attachment, generated reply, or raw customer record is required. The public template contains placeholders and no credential.

## Baseline governance

Eligible observations are summarized with count, median, minimum, maximum, p75, p90, IQR, and MAD. Those statistics are descriptive. One sample is always insufficient, and each specification sets its own higher floor based on operating frequency, variance, coverage, and representativeness.

Candidate generation excludes rejected, ineligible, and explicitly audited-exclusion rows at the query layer. A reviewer evaluates sufficiency, source health, version consistency, boundaries, outliers, and representativeness. Verification requires current candidate evidence and verified published source evidence. A later baseline may reference the prior verified baseline; prior history remains immutable.

Outliers are never silently removed. Valid reasons are instrumentation failure, duplicate, known nonrepresentative event, or corrupted boundaries, each with reviewer and explanation. The raw observation remains.

## Economic claim boundary

Operational improvement does not create ROI. Economic value still requires the Stage 4B model: explicit volume, labor/capacity/revenue relationship, attribution, recoverability, currency and time basis, and evidence. Pending or overlapping streams never become verified realized value.

## Test Email Agent reference

Test Email Agent is the first strict-production reference configuration: `email-processing-duration`, definition version 1, explicit trigger-to-draft/audit completion boundaries, seconds, one completed execution per observation, stable workflow-version requirement, and a five-sample candidate floor. Its existing v2 reporter remains compatible while new integrations use the generic v3 specification protocol.

## Live workflow value

In **Internal → Measurement & value → Workflow value**, open a workflow. Describe the work and set a manual time (minutes) or dollar (USD) range per run. Use equal bounds for a fixed rate. **Save live rate** applies it to the workflow’s full history and future runs. Draft changes stay private until activated. Deactivating the rate removes the client estimate.

Every execution reported to Delaro counts once, including failed and test runs. Repeated reports for the same organization, workflow and external execution ID update one row. The dashboard groups by last event date in UTC. It never reads a manually entered volume or requires a measurement, approval or realization for each run. A configured rate with no recorded runs yields zero estimated volume. Workflows without a rate remain pending.

Overview combines execution counts. Impact shows separate estimates by workflow and selected months. Workflow detail uses the selected days. The calculation assumes one unit of work per run. Failures, human review and editing can reduce actual savings. Estimated manual effort and gross dollar value stay separate from verified financial results and measured performance.

The client reloads analytics on execution events, on return to the tab and every 30 seconds while visible. Counts and estimates come from the same database snapshot. Clients receive daily aggregates for visible workflows. No private observation subscription is required.
