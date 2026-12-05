# Stage 5C — investigation assistance and reviewed recommendations

Updated 4 December 2026.

Stage 5C extends a confirmed Stage 5B constraint into a structured, internal consulting workflow:

`Confirmed constraint → investigation → causal context → intervention options → human-reviewed recommendation`

It does not autonomously diagnose root cause, choose a technology, approve an intervention, remediate an operation, publish a client finding, or create a financial claim.

## Investigation model

`constraint_investigations` is the tenant-owned investigation record. It can be opened only for a human-confirmed formal constraint. The database derives organization, process, process-step, system, and actor context instead of trusting browser-submitted tenant identifiers. Repeated open requests reuse the existing investigation.

Supporting records are deliberately structured:

- `investigation_questions`: questions with owner, priority, state, and resolution.
- `investigation_evidence_requests`: requested source material with owner, due date, state, and response.
- `investigation_evidence`: append-only observations, documents, counterevidence, unknowns, inferences, and human conclusions.
- `investigation_events`: append-only lifecycle and review history.

Facts, inferences, and conclusions remain distinct. Counterevidence and unknowns are first-class records rather than prose hidden inside a recommendation.

## Causal context

`causal_mechanisms` stores candidate mechanisms, not declared root causes. A mechanism can be candidate, investigating, supported, or rejected. Evidence relationships record whether each item supports, contradicts, or provides context.

The application derives a conservative confidence state from evidence completeness, source independence, counterevidence, and unresolved unknowns. The database never labels a mechanism as a confirmed root cause.

## Intervention comparison

`intervention_options` supports policy, process, staffing, deterministic automation, AI assistance, system change, and no intervention. Technology is therefore one option category rather than the default answer.

`intervention_option_evaluations` records explicit tradeoffs such as reliability, operational fit, implementation effort, maintainability, reversibility, evidence strength, and risk. The comparison helper exposes its rules and does not produce an opaque score. `intervention_cost_assumptions` keeps assumptions reviewable and never turns them into realized value.

The recommended option must address a supported mechanism, have reviewed tradeoffs, explain why it is the simplest reliable intervention, and include a measurement plan. No-action recommendations are allowed when evidence does not justify intervention.

## Human recommendation lifecycle

`investigation_recommendations` begins in draft and retains the proposing internal membership. Supporting alternatives, evidence, and the measurement plan are separate tenant-owned records.

Only an authenticated active `delaro_admin` or `delaro_consultant` acting as a human user can move a recommendation through review and approval. PostgreSQL triggers reject service-role and automation writers even if a request retains a user subject. Recommendation state, reviewer attribution, and decision timestamps are database-controlled.

An approved recommendation may link to the existing Decisions, Improvements, or Implementations systems; Stage 5C does not create a parallel approval or project model.

## Internal workspace

`Internal → Intelligence` now contains:

- Signals
- Constraints
- Investigations
- Recommendations

The investigation workspace presents the confirmed constraint, evidence ledger, counterevidence, unknowns, causal mechanisms, option comparison, recommendation rationale, alternatives, measurement plan, and lifecycle history. Controls expose only valid next states. Stage 5C records have no client-facing policy or client route.

## Verification performed

- `npm test`: 111 passed, 0 failed.
- `npm run typecheck`: passed.
- `npm run build`: passed with the existing public Supabase environment; 43 routes generated.
- Stage 5C live rollback SQL: passed and fixtures rolled back.
- Stage 5A live regression SQL: passed and fixtures rolled back.
- Stage 5B live regression SQL: passed and fixtures rolled back.
- Live service-role mutation attempt: rejected by the Stage 5C human-review guard.
- Live human review and approval: passed with an active internal membership.
- Cross-tenant, client-role, and suspended-member access: denied.
- Impeccable detector: no findings and no suppressions.
- Desktop and 390 × 844 browser review: no page-level overflow; the option table remained inside its accessible horizontal region; no console errors were recorded.
- Post-migration Supabase security and health advisors: no new Stage 5C finding. A focused index migration covers every new foreign-key join path reported by the performance advisor; the empty production tables now report expected unused-index informational notices instead.
- Vercel production deployment `dpl_CzG5VbRXDtqVHm7dwB7mKkzh2PFw`: `READY` from application commit `b3bc4c2f51ae64b629bcf422609c9e855df93b91`; authenticated Investigations and Recommendations smoke checks passed with no browser or runtime errors.
- Production read-only check: zero confirmed constraints, zero investigations, zero causal mechanisms, and zero recommendations.

The production result is therefore **No production investigation is eligible yet**. No live causal conclusion, intervention recommendation, or value claim is presented.

## Synthetic acceptance cases

The positive illustrative case models a scheduling-review capacity constraint. It compares policy, staffing, deterministic rules, AI assistance, and no intervention. Deterministic automation remains under human review; it is not automatically approved.

The negative case contains conflicting evidence and unresolved unknowns. Recommendation eligibility remains withheld. Both cases are explicitly synthetic and are never written into production client data.

## Known limitations

- A real production Stage 5C journey cannot begin until a Stage 5B constraint is supported and human-confirmed.
- Optional AI assistance was not implemented. There is no approved grounded provider or bounded evidence pipeline, and Stage 5C does not require AI to operate.
- Client publication remains a separate reviewed action through existing client-safe surfaces.
- Economic value must continue through the existing measured and evidence-backed value-realization model; investigation assumptions are not ROI.
- Supabase leaked-password protection and the previously documented Auth, live HubSpot, dependency, and document-governance blockers remain outside Stage 5C.
