# Stage 5B — constraint intelligence

Updated 3 December 2026.

Stage 5B extends deterministic operational detection into a reviewed consulting workflow:

`Operational data → persistent signal → evidence pattern → constraint hypothesis → human investigation → confirmed constraint → opportunity`

It does not use an LLM, infer causality, confirm root cause, create opportunities automatically, publish client findings, or calculate financial value.

## Stage 5A persistence hardening

Metric deterioration now counts consecutive current observations that remain materially outside the acceptable reference threshold. It does not require each observation to be worse than the one before it. A reference value of `10`, a 30% deterioration threshold, and current values `17, 17, 16.5, 17.2` therefore produce a persistent-breach count of `4`.

Rule persistence is explicit:

- `immediate`: the first qualifying breach may surface.
- `consecutive_breaches`: qualifying observations must remain beyond the detector threshold.
- `consecutive_evaluations`: repeated detector evaluations must continue to breach.
- `sustained_duration`: the breach must remain active for the configured minimum duration.

Existing source-health rules migrated to `immediate`; metric deterioration rules migrated to `consecutive_breaches`; workflow rate/duration rules migrated to `consecutive_evaluations`. A migration-safe backfill temporarily disables only the attribution trigger and restores it in the same transaction.

## Data model

`constraint_hypotheses` is the reviewed intermediate record. It is tenant-owned, internal-only, and links to the existing `process_constraints` and `opportunities` tables rather than duplicating them.

Supporting records:

- `constraint_hypothesis_signal_links`: supporting, counterevidence, and context signal relationships.
- `constraint_hypothesis_evidence`: append-only analyst evidence, counterevidence, unknowns, and investigation records. Corrections supersede rather than rewrite history.
- `constraint_hypothesis_events`: lifecycle audit history.
- `constraint_signal_links`: evidence carried into a confirmed formal constraint.

Human provenance is retained on confirmed constraints and promoted opportunities through database-derived membership IDs and timestamps.

## Deterministic synthesis

The evaluator analyzes bounded Stage 5A outputs, not raw history:

- no more than 500 active or acknowledged signals;
- no more than 1,000 recent evaluations;
- no more than 1,000 active rules.

A candidate requires at least two independent, trusted signals mapped to the same process with overlapping evidence windows. The stable cluster key combines organization, process, and the active-pattern version, preventing repeat evaluations from creating duplicate candidates. Missing process mapping, non-overlapping windows, weak source trust, or a score below the review threshold produces no candidate.

The current deterministic score is explainable as:

- evidence strength;
- process concentration;
- independent/cross-metric agreement;
- source trust;
- mapping quality;
- recurrence;
- economic relevance;
- counterevidence deduction;
- unknowns deduction.

High confidence requires independent evidence, adequate source trust and mapping quality, and no strong counterevidence. Signal count by itself cannot produce high confidence.

Economic context only increases investigation relevance. It never translates deterioration into loss or value at risk.

## Human review and promotion

The database enforces the lifecycle:

`Candidate → Investigating → Supported → Confirmed`

or:

`Candidate / Investigating / Supported → Rejected → Investigating`

Automated/service writers may create or reevaluate candidates but cannot change review state, analyst notes, formal-constraint linkage, confirmation attribution, or opportunity linkage.

Confirmation requires:

- a supported hypothesis;
- a mapped process;
- at least two linked supporting signals;
- an internal Delaro membership;
- an explicit issue description, severity, and frequency.

`confirm_constraint_hypothesis` atomically creates or links the existing formal constraint, stamps analyst attribution, copies the signal lineage, keeps the constraint private, and marks the hypothesis confirmed.

`promote_constraint_hypothesis_to_opportunity` requires a confirmed formal constraint and explicit 1–5 diagnostic scores. It calculates the existing Delaro opportunity score and priority in PostgreSQL, creates an internal `Investigate` opportunity, links the existing diagnostic record, and records promotion provenance. The RPC has no annual-value input; `estimated_annual_value` is always `NULL` at promotion.

## Internal workspace

`Internal → Intelligence → Constraint hypotheses` provides:

- client, state, confidence, severity, area, and economic-context filters;
- aggregate severity and persistence;
- score-component explanation;
- supporting evidence and counterevidence;
- operational and economic context;
- unknowns and investigation suggestions;
- append-only evidence capture and analyst notes;
- existing-constraint linking;
- human status, confirmation, and opportunity gates;
- lifecycle history.

Hypotheses have no client policy. A client sees only separately reviewed and published findings through the existing constraint/improvement surfaces.

## Verification performed

- `npm test`: 102 passed, 0 failed.
- `npm run typecheck`: passed.
- `npm run build`: passed with the configured public Supabase environment; 41 routes generated.
- `supabase/tests/stage5a_operational_intelligence.sql`: passed live, fixtures rolled back.
- `supabase/tests/stage5b_constraint_intelligence.sql`: passed live, fixtures rolled back.
- Impeccable detector: no findings and no suppressions.
- Desktop and 390 × 844 responsive browser review: no page-level horizontal overflow; evidence rows remained readable.

The synthetic database scenario passed candidate review, immutable counterevidence, rejection/reopen history, formal confirmation, signal-lineage transfer, and conservative opportunity promotion. All fixtures rolled back.

Production read-only acceptance found zero active/acknowledged Stage 5A signals, zero hypotheses, zero confirmed hypotheses, and zero hypothesis-derived opportunities. The production outcome is therefore **Insufficient evidence for constraint analysis**. No live diagnosis is claimed.

## Known limitations and recommended Stage 5C scope

- Current synthesis is strongest for signals concentrated in one mapped process. Shared-system patterns across unrelated processes should be added only when relationship coverage is adequate.
- Step and system concentration depend on existing metric/process mappings; sparse mappings remain explicit unknowns.
- Signal sequence is retained in timestamps but is not yet presented as a dedicated sequence view.
- Reopening a previously resolved formal constraint remains a deliberate analyst action in the existing Constraints workspace.
- Client-safe publication remains separate and must use reviewed summaries.
- Stage 5C should focus on investigation assistance, causal-context organization, structured correction/supersession UX, and reviewed recommendations—not autonomous remediation.
