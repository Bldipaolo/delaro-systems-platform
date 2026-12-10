# Measurement architecture

Apply `supabase/migrations/20261008232306_20261007231420_client_improvement_narratives.sql` and `supabase/migrations/20261008232308_20261007231423_measurement_architecture.sql` after the operational-model migrations. The migrations add no demo or actual-result rows.

```text
initiatives ──< measurement_metrics >── processes / process_steps
    │                    ├── measurement_specifications ──> workflows / sources
    │                    │       ├── metric_observations
    │                    │       └── metric_baseline_candidates
    │                    ├── metric_baselines ──> measurement_evidence
    │                    ├── metric_targets
    │                    └── metric_observations ──> measurement_evidence
    └── initiative_client_narratives
```

`measurement_metrics` defines the unit, direction, source system, method, cadence, owner, and client visibility. A baseline and target are separate records. The current value is **derived** from the latest verified observation; it is never auto-filled from a target or from the older `process_metrics` table. Each observation records its period, timestamp, source, contributor, evidence, and verification state. Evidence records may reference a source document or attachment and have their own verification state.

`measurement_specifications` defines how an automated observation is produced: workflow, bounded measurement kind, canonical unit, business meaning, explicit duration boundaries where applicable, sample/aggregation semantics, provenance policy, baseline policy, Stage 5 eligibility, workflow-version policy, and measurement-definition version. New reporters use deterministic execution-plus-specification identity, so one workflow execution may emit multiple metric observations safely. Existing reporters remain compatible.

Strict-production specifications permit only version-matched, provenance-validated `representative` observations in baseline analytics, source-health recovery, verification, and Stage 5A. Legacy-compatible specifications intentionally permit `representative` and `unclassified` observations. Synthetic connectivity and controlled internal observations remain retained and visible internally but never become business evidence.

Baseline candidates contain descriptive robust statistics and exclusion counts; they never become verified automatically. The database prevents one-sample baselines, requires the specification's metric-specific sufficiency floor, rejects stale candidates, requires verified published evidence and a healthy configured source, and attributes the final review to an active Delaro reviewer. New verified baselines reference the prior verified baseline rather than overwriting it. Audited observation exclusions preserve the raw row and record a bounded reason, explanation, reviewer, and timestamp.

Every table is tenant-scoped with `organization_id`, composite tenant foreign keys, RLS, and authenticated grants. Delaro administrators and consultants manage measurement data. Clients read published metrics and targets, but baselines and observations are readable only when both the record and its client-visible evidence are verified. Pending or rejected observations are not reported as actual results. The client loader checks this again before constructing Impact data.

Stage 4C adds a source and mapping layer in front of the same observation model. Automated observations retain their measurement source, mapping, external record key, provider timestamp, and payload-free idempotency event. Connector data remains `observed/submitted` until the existing evidence workflow verifies it. Source health appears in Impact, and unhealthy source state marks linked economic inputs stale without deleting historical measurements. See [Stage 4C automated measurement sources](stage4c-automated-measurement.md).

`initiative_client_narratives` holds approved intervention, implementation, expected-result, current-state, and measurement-plan summaries. The Improvements loader only displays initiatives with a client-visible narrative and combines those with published operational constraints and metrics. It never reads internal opportunity scores or `initiative_internal_details`.

The Northstar values are local, explicitly labeled demo estimates. Their actual values are null. This pass includes read-only client views, not measurement entry or verification actions; those require a separate authorized internal workflow. Existing `process_metrics` remains for operational mapping and is not migrated into the evidence-led measurement model automatically.
