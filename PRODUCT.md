# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Delaro serves two deliberately separated audiences:

- Client leaders and operating teams use the client workspace to understand how their operation works, what needs attention, which improvements are underway, what decisions require their input, and which outcomes are supported by evidence.
- Delaro administrators and consultants use the internal workspace to map operations, investigate constraints, develop business cases, govern implementation, review evidence, monitor connected workflows, and coordinate incident response across authorized client organizations.

Users may belong to more than one organization. The active organization is resolved from authenticated memberships; browser-supplied tenant identity is never authoritative.

## Product Purpose

Make operational reality legible and actionable without requiring clients to learn Delaro's consulting terminology. The platform connects people, processes, systems, data, decisions, actions, and outcomes so a client can understand what is changing, why it matters, what requires human input, and what has actually been verified.

Success means Delaro can run a real client engagement from onboarding and operational diagnosis through implementation, measurement, value realization, monitoring, incident response, and reporting while preserving evidence, tenant isolation, and human accountability.

## Positioning

Delaro is an operational-intelligence and consulting delivery system, not a generic project-management, CRM, workflow-builder, or AI-assistant product. Its distinguishing mechanism is the governed chain from operational evidence to human-reviewed action:

`Operations → Signals → Constraints → Opportunities → Decisions → Improvements → Measurement → Verified impact`

Connected workflow and source telemetry can provide evidence, surface exceptions, and support recovery monitoring. It does not independently diagnose root cause, approve recommendations, execute remediation, or manufacture business value.

## Operating Context

The product is used throughout an ongoing Delaro client engagement:

- Delaro maps operational areas, processes, steps, systems, handoffs, dependencies, constraints, and metrics.
- Internal consultants investigate evidence, compare technology-neutral interventions, develop opportunities and business cases, and prepare client-safe publication records.
- Clients review operations, improvements, impact, files, workflow health, incidents, and decisions requiring their attention.
- Formal implementation work tracks approved delivery, architecture, deployment, and measurement. Existing n8n workflows may also be registered directly for monitoring without first creating a consulting implementation.
- Measurement progresses from baseline and expected improvement to submitted observations, reviewed evidence, and verified actual results.
- Economic analysis separates theoretical maximum, realistically recoverable, expected, and verified realized value. Calculation inputs and evidence remain auditable.
- Operational signals may become governed incidents with ownership, acknowledgement, investigation, mitigation, recovery, reviewed client communication, resolution, and post-incident learning.

Supabase provides authentication, organization-scoped data, RLS, private document storage, and audit-oriented PostgreSQL controls. Vercel hosts the Next.js application and scheduled server routes. Demo mode is an explicitly isolated development experience and is never a production data fallback.

## Capabilities and Constraints

- The platform is multi-tenant. Tenant-owned records carry `organization_id`; application authorization and Supabase RLS both enforce organization and role boundaries.
- Internal Delaro roles are `delaro_admin` and `delaro_consultant`. Client roles are `client_admin`, `client_user`, and `read_only`. Internal routes and private diagnostic fields are not client surfaces.
- Client publication is an explicit reviewed boundary. Internal notes, opportunity scores, causal uncertainty, credentials, raw event records, and unpublished evidence must remain private.
- Human approval is required for consequential decisions and implementation transitions. Automation may collect evidence, classify bounded states, create candidates where explicitly permitted, and perform narrow recovery transitions; it may not impersonate a reviewer or close the loop on high-risk action.
- Pending, rejected, estimated, expected, and verified states remain distinct. Unverified measurements never become actual results, and expected value never becomes realized value by inference.
- The product must not fabricate business metrics, ROI, production success, evidence quality, or incident outcomes. Missing evidence remains visibly pending.
- Reporter credentials are scoped, revocable, and hashed at rest. Provider credentials and service-role secrets are server-only and never exposed to the browser or tenant-readable tables.
- Client documents use private storage, validated file types and sizes, and short-lived authorized downloads. Malware scanning, DLP, and formal retention policy remain open production constraints.
- Incident runbooks are internal guidance only. Stage 6A contains no autonomous remediation or runbook execution path.
- Current scheduled source and incident cycles are limited by the Vercel Hobby plan to daily execution unless a higher-frequency authenticated scheduler or plan is introduced.

## Brand Commitments

The product and company name is Delaro Systems. Client-facing language must be plain, calm, and operationally credible, with outcomes and consequences explained before consulting terminology. The established identity is architectural, editorial, restrained, and confident. It must not read as a generic SaaS dashboard, AI startup, CRM, project-management application, or flowchart builder.

The Delaro monogram and logo asset in `public/brand/delaro-mark.png` are the product's current identity assets. The isolated monogram should not be enclosed in an invented decorative badge.

## Evidence on Hand

- `docs/production-readiness.md` records executed application, browser, database, authorization, tenant-isolation, and deployment acceptance results alongside remaining blockers.
- `docs/pilot-runbook.md` defines the evidence-preserving single-client pilot workflow and its security stop conditions.
- `docs/stage4a-business-impact.md`, `docs/stage4b-economic-impact.md`, and `docs/stage4c-automated-measurement.md` document measurement, economic-value, and source-ingestion boundaries.
- `docs/stage5a-operational-intelligence.md`, `docs/stage5b-constraint-intelligence.md`, and `docs/stage5c-investigation-recommendations.md` document signal, constraint, investigation, and recommendation controls.
- `docs/stage6a-incident-response.md` documents the governed incident lifecycle, recovery boundary, alert architecture, and runbook safety model.
- Genuine authenticated n8n success and controlled failure telemetry have been observed for the Test Email Agent monitoring path. This proves monitoring transport and attribution, not the workflow's business outcome.
- Northstar Manufacturing content and the offline HTML export are illustrative demo material only. They are not client evidence and must remain separated from production data.
- No testimonials, independent case studies, verified marketing benchmarks, or generally applicable ROI claims are currently established. Future product work must not invent them.
- No production incident was eligible during Stage 6A acceptance, and live HubSpot synchronization remains unverified.

## Product Principles

- Make operational reality understandable before adding abstraction.
- Preserve a visible chain from evidence to decision, action, measurement, and outcome.
- Keep human review at every consequential diagnostic, approval, publication, and value-claim boundary.
- Treat tenant isolation and client/internal separation as product behavior, not implementation detail.
- Prefer an explicit pending or unknown state to an unsupported success, diagnosis, or financial claim.

## Accessibility & Inclusion

Support keyboard and screen-reader navigation, semantic structure, visible focus, readable contrast, responsive layouts, and reduced-motion preferences. Dense internal tools may expose more information than client surfaces, but neither workspace may require pointer-only interaction or desktop-only access.
