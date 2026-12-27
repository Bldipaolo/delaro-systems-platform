# Production readiness acceptance record

The workflow-detail release adds a tenant-authorized internal story and a published-performance database function. The client projection checks active membership, workflow visibility, the metric link, metric publication and verified visible evidence. The measurement SQL fixture checks the client cannot retrieve the internal pilot metric through this function.

## Command center attention · December 2026

The client queue uses open published incidents, actionable published signals, unresolved workflow failures, open exceptions and decisions. Workflow-level failure signals take precedence over raw failures for the same workflow. Open workflow incidents take precedence over both. Other signals retain their own entries. A successful terminal report clears older failure warnings, including on paginated detail views. Execution history and reliability counts retain failures. Baseline evidence review stays in the consultant queue.

Atlantic's production observations at inspection comprised 38 successes, two historical failures, six representative timing samples and a healthy source. The latest execution succeeded, with zero open incidents or signals and no verified baseline. Client-role browser acceptance requires an authenticated client session.

## Operational command center · 11 December 2026

The client overview uses published incidents and signals, workflow telemetry, open decisions, improvements and the existing economic summary. The consultant home groups active incidents, source problems, signals, constraints, investigations and recommendations for the selected organization. Counts come from tenant-filtered queries under the signed-in session. The internal measurement view uses invoker permissions and limits each displayed median to the latest 100 eligible observations. Candidate review and verification still take place in Measurement.

Updated 10 December 2026.

**Status: The tested Stage 1–6A.1 controls pass at the database and application layers. Reusable strict workflow measurement is live and four representative Test Email Agent samples reconcile to n8n, but the platform is not yet operationally validated for a pilot because the configured five-sample floor and human-reviewed verified baseline have not been reached. Email-provider configuration, short-interval incident scheduling, leaked-password protection, live client-only acceptance, live HubSpot acceptance, dependency advisories, and document operating procedures also remain open.**

## Reusable measurement framework hardening — 10 December 2026

| Control or journey | Result | Actual verification | Evidence / limitation |
| --- | --- | --- | --- |
| Versioned measurement specification | PASS | Applied production migrations and queried the Test Email Agent reference specification. | Declarative kind, unit, basis, boundaries, role, provenance policy, baseline policy, Stage 5 policy, workflow version, and definition version are tenant-scoped. No executable code is stored. |
| Generic event identity and multi-metric execution | PASS | Unit tests plus live rollback SQL reported a duration and a count metric from one fixture execution. | `<executionId>-<measurementSpecKey>` remained idempotent per metric and did not collide across metrics. Existing Test Email Agent v2 identity remains compatible. |
| Strict versus legacy policy | PASS | Unit and SQL tests exercised representative, unclassified, controlled, and connectivity classifications. | Strict production accepts only version-matched, provenance-validated representative records for source health, baseline, verification, and Stage 5A. Legacy-compatible metrics intentionally retain representative/unclassified analytics. |
| Duration and non-duration compatibility | PASS | SQL ingestion accepted explicit-boundary duration and boundary-free count observations after the forward constraint migration. | Duration values reconcile to seconds/minutes/hours. Count/rate-style metrics retain workflow execution identity without fake duration boundaries. |
| Baseline candidate governance | PASS | SQL rejected one sample, generated a two-sample median candidate, required verified published evidence and human review, then created a verified immutable baseline. | Candidate statistics are descriptive; stale candidates are rejected; raw exclusions remain retained and attributed. Fixture transaction rolled back. |
| Prior baseline preservation | PASS | Schema and SQL review path permit multiple verified baselines and link a new baseline to the prior verified baseline. | Verified history is immutable; one open submitted review per metric is enforced. Production has no verified pilot baseline yet. |
| Tenant and role isolation | PASS | SQL switched to client and suspended identities and queried governance records. | Both received zero specification/candidate rows; internal actions and RPCs derive active reviewer membership server-side. |
| Stage 4/5 regression | PASS | Re-ran Stage 4A ingestion/live-pilot, Stage 4C mapping/source, and Stage 5A live rollback suites. | All passed after the measurement migrations; fixtures rolled back. |
| Full SQL acceptance directory | PASS | Executed every file in `supabase/tests` against production after all three migrations. | 19 of 19 scripts passed; each fixture transaction rolled back. |
| Unit suite / TypeScript / production build | PASS | `npm test`, `npm run typecheck`, and `npm run build` with existing production configuration. | 125 tests passed; TypeScript exited 0; Next.js built all 46 routes. |
| Live Test Email Agent reconciliation | PASS for four samples | Compared n8n executions 2153–2156 and total runtimes with stored IDs, versions, UTC boundaries, values, and receipt timestamps. | Exact boundary deltas: 18.565s, 24.415s, 23.287s, 22.027s. Same workflow and definition versions. Source healthy. |
| Live verified baseline | NOT TESTED / NOT ELIGIBLE | Production query counted 4 eligible representative, 12 connectivity, 0 controlled, 0 verified observations, and 0 verified baselines. | The specification requires 5 samples. No candidate or baseline was forced; descriptive median 22.657s is not a baseline. |
| Post-migration database advisors | PASS WITH FOLLOW-UP | Ran Supabase security, performance, and health advisors after migration. | Health returned no findings. The security advisor reports the intentionally inaccessible private source tables, three guarded authenticated `SECURITY DEFINER` RPCs, and leaked-password protection disabled. Performance reports broader legacy foreign-key/index work. The guarded RPCs are role/tenant checked and covered by negative SQL tests, but should receive explicit risk acceptance or later private-schema redesign. |

Applied migrations:

- `measurement_framework_hardening`
- `measurement_framework_non_duration_boundaries`
- `measurement_framework_guard_fix`

Remaining measurement blocker: allow normal representative activity to continue, reconcile at least the next eligible sample, review time coverage/version consistency/source evidence, generate the candidate, and complete explicit internal baseline review. Stage 6B remains blocked until that real milestone or stronger pilot evidence changes the roadmap.

This record covers the Stage 1 hardening performed after commit `4c0e44b04dacd1499d1a7ad63e2bece09c8f1895` and the focused Stage 2 implementation-management verification appended below.

## Acceptance matrix

| Journey or control | Result | Actual test method | Evidence / reproduction | Remaining blocker |
| --- | --- | --- | --- | --- |
| Baseline commit review | PASS | Inspected Git `main` at `4c0e44b` and traced the four reported paths before editing. | Reproduced action-only initiative approval, ignored callback `next`, split provisioning writes, and `listUsers({ page: 1, perPage: 1000 })`. | None. |
| Database implementation-approval guard | PASS | Live rollback SQL with `SET LOCAL ROLE authenticated`; authenticated Data API update using a real test session. | Build, Test, Deploy, Measure, and Complete were rejected before approval with PostgreSQL `P0001`. Build and Complete succeeded after the assigned client approval finalized the linked decision. | None. |
| Atomic, retry-safe organization provisioning | PASS | Live rollback SQL called `provision_client_organization` twice with one request UUID, attempted it as `client_admin`, and injected a membership trigger failure. | One organization and one owner membership after retry; unauthorized call rejected; forced membership failure left zero organization rows. | None. |
| Existing-account and duplicate-invite resolution | PASS | Node unit tests with Auth/profile directory mocks. | Existing users resolve by the profile email index and `getUserById`; a concurrent duplicate-invite race resolves the newly created account. No Auth-user pagination is used. | Live email delivery still untested. |
| Safe invitation callback redirect | PASS | Unit tests for callback destination validation plus production build. | `/account` is accepted; external, protocol-relative, backslash, and internal-workspace redirects fall back to `/overview`; recovery always returns `/account?recovery=1`. | None in code. |
| Brand-new invitation → password setup | NOT TESTED | Attempted public Auth creation and inspected Auth logs. | Supabase returned `over_email_send_rate_limit`; Vercel does not have `SUPABASE_SERVICE_ROLE_KEY`, so the application invitation action could not be executed. | Configure the server-only key, SMTP/rate limits, and allowed production callback; then complete one real invitation. |
| Password login and session-backed workspace | PASS | Authenticated browser smoke on the production build with two temporary password users. | Both internal and client users reached `/overview`; internal user reached `/opportunities`; client user received no internal-navigation control. | Invitation-originated session remains untested. |
| Organization selection | PASS | Authenticated browser smoke with one internal user holding two active memberships. | `/clients` displayed both authorized tenants; switching changed the active client from Acceptance A to Acceptance B. | None. |
| Operational mapping | PASS | Authenticated Data API writes plus client browser `/operations`. | Created an area, process, step, and published constraint. Client page rendered one area, one process, mapped flow, and one known constraint. | No real client data was used. |
| Constraint → opportunity → business case → improvement | PASS | Authenticated Data API lifecycle and rollback SQL regression test. | Private diagnostic linked the mapped constraint to an opportunity; client summary, economic model, and improvement were created in one tenant. Client could not select `constraint_diagnostics`. | None for Stage 1 correctness. |
| Human approval and implementation transition | PASS | Assigned client updated the approval through the Data API; internal user then transitioned the improvement. | Decision received `status=approved` and `decided_at`; pre-approval Build failed, post-approval Build passed. An unassigned internal response failed with `P0001`. | None. |
| Baseline and observation verification | PASS | Authenticated Data API plus client browser `/impact`. | Evidence, baseline, and one observation were verified; a second submitted observation remained hidden. Impact showed baseline 24 hours and latest verified 16 hours. | None for tested path. |
| Verified economic result | PASS | Authenticated Data API plus client browser `/impact`. | Published model showed $500 theoretical, $300 recoverable, $150 expected, and one separately labeled $500 verified cumulative period. A pending second period was excluded. Values were synthetic acceptance data and then deleted. | None for tested path. |
| Client reporting excludes pending results | PASS | Client-role Data API queries and browser Impact view. | Query returned exactly one verified observation and one verified realization snapshot; pending rows returned zero client-visible records. | None. |
| Cross-tenant reads and writes | PASS | Authenticated client Data API against a second tenant plus rollback SQL. | Read returned zero rows; write failed with PostgreSQL `42501`; composite tenant foreign keys rejected cross-tenant links. | Not every table/role pair has a dedicated negative test. |
| Suspended-user access | PASS | Admin suspended the client membership while the client session remained valid, then client queried organizations/processes. | Both queries returned zero rows; membership was reactivated for the remaining smoke test. | Session revocation is not immediate; RLS denied data using live membership status. |
| Client access to internal records/routes | PASS | Client Data API query and authenticated browser request to `/internal/operations`. | Internal diagnostic query returned zero rows; internal URL redirected to `/overview`. | None. |
| Verified-record immutability | PASS | Rollback SQL attempted changes to verified evidence, baseline, observation, realized value, and approved model. | Every mutation was rejected; reviewer/approver membership IDs were database-derived. | Controlled correction records remain future work. |
| Full unit suite | PASS | `npm test`. | 26 tests passed, 0 failed. | Node emitted existing module-type performance warnings only. |
| TypeScript | PASS | `npm run typecheck` in an isolated checkout. | Exit code 0. | None. |
| Production build | PASS | `npm run build` with the existing public Supabase environment. | Next.js 15.5.29 compiled and generated 31 routes. | None. |
| SQL integration suite | PASS | Executed `supabase/tests/pilot_rls.sql` against project `qxebrulkxkdvovleoqao`. | Reported: `pilot RLS, Stage 1 tenancy, atomic provisioning, relationship, suspension, and approval assertions passed`; transaction rolled back. | None. |
| Test-fixture cleanup | PASS | Deleted the temporary acceptance tenants/users and re-counted project records. | Returned to one Auth user, one organization, one membership; zero Stage 1 test users or organizations remained. | None. |
| Post-fix Vercel deployment | PASS | GitHub push auto-deploy, Vercel deployment API inspection, and unauthenticated HTTP smoke checks. | Production deployment `dpl_7D1iN3dEdmcEqHvUxiPDBVqfj2nY` reached `READY`; both Vercel Git source fields matched hardened application commit `0b7f7b5103c872a3a4473296d64e7a57bc6ea215`. `/login` returned `200`, and `/internal/decisions` returned `307` to `/login`. | Invitation delivery configuration remains a separate blocker. |

## Applied migrations

- `stage1_hardening_acceptance`: adds the PostgreSQL initiative-approval trigger and transactional provisioning RPC.
- `fix_atomic_provisioning_retry`: handles PostgreSQL RLS/`ON CONFLICT` interaction and permits only the owning Delaro administrator to reconcile an orphaned provisioning row.

The original Stage 1 migrations and both hardening migrations are applied to Supabase project `qxebrulkxkdvovleoqao`. The integration suite rolls back all of its own fixtures.

## Confirmed controls

- Initiative implementation state is now a PostgreSQL invariant, not merely a server-action check.
- Organization provisioning uses one `SECURITY INVOKER` database transaction and an idempotency UUID supplied by the form.
- Invitation account lookup no longer enumerates the Auth directory or assumes fewer than 1,000 users.
- Callback destinations use a local allowlist and preserve password-recovery behavior.
- Tenant relationships retain composite foreign keys, application authorization, and RLS.
- Internal diagnostics and pending measurements/value periods do not appear on client surfaces.
- Next.js was updated from the vulnerable lockfile version to `15.5.29`; Zod was updated to `4.6.7`.

## Remaining release blockers

1. Add `SUPABASE_SERVICE_ROLE_KEY` to Vercel as an encrypted, server-only variable. Never prefix it with `NEXT_PUBLIC_`.
2. Configure and verify production SMTP/rate limits and Supabase Auth redirect URLs, then execute a genuine invitation through `/auth/callback?next=/account`, set a password, sign out, and sign back in.
3. Enable Supabase leaked-password protection.
4. Resolve or formally risk-accept the PostCSS advisory bundled by Next.js 15.5.29. npm reports the remaining automated fix as a Next.js 16 major upgrade; that upgrade was not introduced during this focused Stage 1 pass.
5. Complete a real-browser client document upload/download test and approve document retention, malware scanning, and deletion procedures before sensitive files are accepted.

## Medium-priority follow-up

- Add negative coverage for every role/table combination rather than only the highest-risk tenant, approval, measurement, and value paths.
- Add controlled correction records for immutable verified claims.
- Add CI deployment checks so Vercel promotion is gated on unit, TypeScript, build, and SQL integration results.
- Perform manual keyboard, screen-reader, and mobile acceptance with the pilot client.

## Stage 2 implementation-management verification — 17 November 2026

Stage 2 adds implementation records beneath approved improvements without connecting to external n8n instances or storing client credentials.

| Journey or control | Result | Actual test method | Evidence / limitation |
| --- | --- | --- | --- |
| Approved improvement → implementation | PASS | Rollback SQL with an authenticated internal JWT subject. | Implementation actor membership was database-derived; parent improvement had a genuine client approval. |
| Structured architecture | PASS | Rollback SQL inserted architecture controls and ordered input, processing, decision, and output items. | Architecture is internal-only. No secret-bearing fields exist. |
| Two n8n workflows registered | PASS | Rollback SQL inserted development and staging workflow metadata under one implementation. | Metadata only; no live n8n connection or credentials. |
| Milestone and publication | PASS | Rollback SQL inserted an implementation-linked initiative milestone and queried it as the client role. | Client saw the published milestone, not private milestone details. |
| Failed test blocks readiness | PASS | Direct authenticated database transition after a required failed test. | PostgreSQL rejected `ready_for_deployment`. |
| Client acceptance enables readiness | PASS | Internal review accepted the criterion, passed the remediated test, and an assigned client approved the linked acceptance decision. | PostgreSQL then allowed `ready_for_deployment`. |
| Deployment bypass prevention | PASS | Direct database update to `deployed` before a deployment record. | PostgreSQL rejected the transition. |
| Immutable deployment history | PASS | Inserted version `1.0.0`, transitioned to Deployed, then attempted an update. | Update was rejected; deployments are append-only. |
| Monitoring ownership | PASS | Attempted Monitoring before operational ownership, then supplied owner/support responsibility. | First transition failed; second passed while retaining the explicit `Monitoring not connected` state. |
| Cross-tenant implementation references | PASS | Attempted an implementation/process link using another tenant's process. | Composite foreign key rejected it. |
| Client privacy boundary | PASS | Queried published implementation data as the client role. | Client saw the implementation and milestone but not architecture, internal details, or workflow registry rows. |
| TypeScript | PASS | `npm run typecheck` in an isolated local checkout. | Exit code 0. |
| Unit tests | PASS | `npm test` in the isolated checkout. | 29 passed, 0 failed. |
| Production build | PASS | `npm run build` with the configured public Supabase environment. | Next.js 15.5.29 compiled 32 routes, including `/internal/implementations`. |
| SQL integration suite | PASS | Executed `supabase/tests/pilot_rls.sql` against `qxebrulkxkdvovleoqao`. | Stage 1 and Stage 2 assertions passed; all fixtures rolled back. |
| Authenticated browser smoke | PASS | Temporary internal test identity and test organization against the local production build. | Password login, active organization context, internal navigation, and the implementation registry rendered successfully. Exact fixtures were deleted and zero remained. |
| Stage 2 Vercel deployment | PASS | Vercel deployment API inspection, production alias inspection, runtime error scan, and unauthenticated HTTP smoke checks. | Deployment `dpl_9vanxcRx1uznAcKtcvjMSc13xADi` reached `READY`; Git source matched `a26d7d4779610add44933f762d1d322769539406`; the production alias was attached; `/login` returned `200`; `/internal/implementations` returned `307` to `/login`; no error-level runtime logs were returned for the first hour. |
| Full browser lifecycle authoring | NOT TESTED | Not executed through every form. | The equivalent lifecycle and negative controls were executed through authenticated SQL; complete multi-form browser acceptance remains required before a live engagement. |
| Live n8n monitoring | NOT TESTED | Out of Stage 2 scope. | Stage 3 must add authenticated event ingestion before health or execution history can be reported. |

Applied Stage 2 migrations:

- `stage2_implementation_management`
- `stage2_foreign_key_indexes`

Post-migration Supabase security and health advisors reported no new schema finding. Leaked-password protection remains the existing Auth release blocker. Performance advisories still include legacy policy/index recommendations; the foreign-key paths introduced by Stage 2 received focused covering indexes.

## Stage 3A live n8n observability — 21 November 2026

Stage 3A establishes the authenticated reporting boundary and client monitoring interface. It does not claim a completed n8n end-to-end connection until a real client-owned workflow reports both a production success and an Error Trigger failure.

| Journey or control | Result | Actual test method | Evidence / limitation |
| --- | --- | --- | --- |
| Workflow-scoped credential creation and rotation | PASS | Live rollback SQL called the authenticated rotation RPC as a Delaro internal role. | Plaintext token is returned only by the server action; the database stores a SHA-256 hash and short hint. Rotation revokes the prior credential transactionally. |
| Invalid credential rejection | PASS | Live rollback SQL called the service-role-only ingestion RPC with the wrong hash. | PostgreSQL returned `42501`; no execution or event row was written. |
| Success and failure ingestion | PASS | Live rollback SQL submitted one successful reporter event and one Error Trigger failure event. | Two current execution rows and three immutable event rows were asserted; all fixtures rolled back. These were simulated protocol events, not actual n8n runs. |
| Idempotency | PASS | Replayed the same workflow/event identifier through the ingestion RPC. | Response marked the replay as duplicate and the event count remained one. |
| Out-of-order safety | PASS | Sent a late `started/running` event after a terminal success. | The audit event was retained and the current execution remained `successful`. |
| Rate limiting | PASS | Set the test credential to four requests per minute and attempted a fifth request. | PostgreSQL raised `program_limit_exceeded`; no fifth execution was written. |
| Payload and error minimization | PASS | Node protocol tests and code inspection. | Strict 32 KB JSON schema rejects unknown fields; common credentials, email addresses, and secret query parameters are redacted from the 500-character error summary. Raw workflow payloads are not stored. |
| Client execution visibility | PASS | Live rollback SQL queried as an active client admin on the published implementation. | Client read two safe execution records and one safe workflow projection, but zero credential or raw event-audit rows. |
| Cross-tenant and suspended access | PASS | Live rollback SQL changed JWT subjects to a second tenant and suspended user. | Both received zero workflow execution rows; direct client insert was denied. |
| Realtime event delivery | NOT TESTED | Verified the table is in `supabase_realtime`; built and browser-smoked the subscription and fallback component. | Client subscribes under its authenticated RLS session, falls back to a 60-second refresh, and exposes manual refresh. A real event-driven browser update awaits the actual n8n acceptance run. |
| Client overview and detail | PASS | Demo-mode browser smoke at `/workflows` and `/workflows/demo-order-sync`. | Overview, freshness, status history, duration, safe failure summary, and drilldown rendered without runtime errors. Demo data was explicitly labeled illustrative. |
| Internal credential controls | PASS | Demo-mode browser smoke at `/internal/workflows`; live SQL tested the backing actions/RPC rules. | Registered workflows, one-time token creation, rotation, revocation, and credential ledger are present. No n8n login or API key field exists. |
| Unit suite | PASS | `npm test`. | 38 tests passed, 0 failed, including the exact middleware exception required by the credential-authenticated endpoint. |
| TypeScript | PASS | `npm run typecheck`. | Exit code 0. |
| Production build | PASS | `npm run build`. | Next.js 15.5.29 compiled 35 routes including ingestion, client Workflows, detail, and internal monitoring. |
| SQL integration | PASS | Executed `supabase/tests/stage3a_workflow_observability.sql` on project `qxebrulkxkdvovleoqao`. | Ingestion, idempotency, ordering, rate limit, private-record, cross-tenant, and suspension assertions passed; all fixtures rolled back. |
| Actual n8n success | NOT TESTED | No client-owned n8n instance or workflow was available in this session. | Follow `docs/integrations/n8n-observability.md` and run a published test workflow. This is a Definition-of-Done blocker. |
| Actual n8n Error Trigger failure | NOT TESTED | No published n8n Error Trigger workflow was available. | Trigger one controlled production failure. Manual n8n executions do not activate Error Trigger. This is a Definition-of-Done blocker. |

Applied Stage 3A migrations:

- `stage3a_live_n8n_observability`

### Live integration update — 24 November 2026

| Acceptance area | Status | Actual verification | Remaining blocker |
|---|---|---|---|
| Genuine n8n success | PASS | `Test Email Agent` sent authenticated production telemetry to the deployed ingestion endpoint; n8n received `accepted: true, duplicate: false`, Supabase stored successful execution records, and the Atlantic client Workflows page displayed monitoring live. | None for success reporting. |
| Importable success template | PASS | Automated tests parse the exported JSON, assert the success reporter node and production endpoint, and scan for embedded Delaro tokens. | Operators must select the correct Header Auth credential after import. |
| Importable Error Trigger template | PASS | Automated tests parse the exported workflow, assert Error Trigger as the first node, verify sanitized bounded failure metadata, and scan for embedded secrets. | Genuine automatic Error Trigger execution still required. |
| Controlled failure template | PASS | Automated tests assert the isolated Webhook → Stop And Error structure and inactive import state. The template was imported into n8n Cloud, linked to the error reporter, published, invoked once through its production webhook, and then unpublished. | Retain the unpublished workflow only as a reversible acceptance harness. |
| Genuine n8n failure | PASS | The published controlled workflow failed automatically as n8n execution `2136`; the separate Error Trigger reporter completed as execution `2137`. Supabase stored execution `2136` for `Test Email Agent` with status `failed`, source `n8n_error_trigger`, the fixed generic summary, and changed monitoring status to `degraded`. | This verifies monitoring transport and attribution, not the email agent's business behavior. |
| Coverage clarity | PASS | Internal workflow records independently show verified success reporting, verified failure reporting, and connection freshness. Client copy distinguishes a reported workflow failure from monitoring disconnection. | None. |
| Sensitive error handling | PASS | Unit tests cover Bearer tokens, JWT-like tokens, email addresses, credential assignments, URLs, query secrets, and network addresses. | Sanitization reduces exposure but cannot classify every possible secret; templates intentionally send a fixed generic summary. |

The live failure test processed no customer payload. `Delaro - Controlled Failure Test` used an empty POST followed by a fixed Stop And Error node and was unpublished immediately after verification. The reusable `Delaro - Error Reporter Template` remains published, and `BCPA Email Agent - Stage 5 Production Hardening` remains published with that Error Workflow selected.
- `stage3a_advisor_hardening`
- `stage3a_execution_policy_hardening`

The post-migration Supabase security advisor reports one intentional warning for the client-safe `get_client_workflow_monitoring` `SECURITY DEFINER` RPC. It is executable only by authenticated users, verifies active organization membership internally, returns an explicit safe column projection, and does not expose instance references, external workflow IDs, credential data, or raw event records. Leaked-password protection remains a separate pre-existing Auth blocker.

## Stage 3B simplified workflow onboarding — 23 November 2026

Stage 3B removes the implementation prerequisite from workflow monitoring without creating a second ingestion path. Existing implementation-linked workflows remain in `implementation_workflows`; the implementation relationship is now optional, and direct registrations use the same scoped credentials, event tables, client projection, and monitoring UI.

| Control | Result | Actual verification | Remaining blocker |
| --- | --- | --- | --- |
| Direct client registration | PASS | Applied `simplify_n8n_workflow_onboarding`; rollback SQL called `register_monitored_workflow` with no implementation and asserted the workflow plus credential were created atomically. | None in schema/action path. |
| Tenant and role enforcement | PASS | SQL changed JWT subjects across two organizations. A foreign internal user could not register in tenant A; tenant B client received no tenant A workflow or executions. | Browser role smoke still required after deployment. |
| Credential storage | PASS | SQL asserted the credential row contains only a SHA-256 digest and token hint. Client roles read zero credential rows. | Plaintext token must be copied once into the client-owned n8n credential store. |
| Evidence-derived status | PASS | Direct `connected` update before telemetry raised `check_violation`; authenticated success changed the workflow to connected and a newer authenticated failure changed it to degraded. | Stale remains time-derived in the application and needs a live elapsed-time acceptance check. |
| Existing linked workflows | PASS | The Stage 3B SQL suite inserted an implementation-linked workflow and verified the client projection returned it alongside the standalone workflow. The Stage 3A SQL suite also passed after migration. | None found. |
| Client-safe visibility | PASS | Standalone published workflow and execution rows were visible only through the client-safe projection/RLS. Instance URL, external ID, credentials, and raw event audit remained internal. | None found. |
| Unit and TypeScript checks | PASS | `npm test` passed 40/40, including workflow parser, state, credential, payload, and mobile checks; `npm run typecheck` exited 0. | None. |
| Production build | PASS | A clean lockfile install followed by `npm run build`; Next.js 15.5.29 compiled all 35 routes, including internal onboarding and ingestion. | None. |
| Regression SQL | PASS | `pilot_rls.sql`, `stage3a_workflow_observability.sql`, and `stage3b_workflow_onboarding.sql` all passed against the connected project with fixtures rolled back. | None. |
| Atlantic Operations Group readiness | PASS | Live read-only query confirmed the active organization and one active internal membership. | A real workflow URL/ID and n8n access are required from the operator. |
| Genuine n8n Cloud execution | NOT TESTED | No n8n Cloud workflow or execution credential was available in this session. | Required before claiming end-to-end connectivity. |

Applied Stage 3B migration:

- `simplify_n8n_workflow_onboarding`
- `allow_service_telemetry_updates`

The post-migration advisor found no new health or security finding. The existing client-safe `get_client_workflow_monitoring` warning and disabled leaked-password protection remain as documented above. Performance advice remains limited to pre-existing policy/index recommendations plus expected unused-index notices on newly created test-age indexes.

## Stage 4C automated measurement sources — 26 November 2026

Stage 4C extends the existing Stage 4A observation and Stage 4B value models. Provider data is normalized into the existing observation contract; raw provider payloads, client login credentials, and decrypted connector secrets are not retained in tenant-readable tables.

| Control or journey | Result | Actual verification | Evidence / limitation |
| --- | --- | --- | --- |
| Measurement-source schema and tenant ownership | PASS | Applied all incremental Stage 4C migrations to Supabase project `qxebrulkxkdvovleoqao`; reran the Stage 4C schema SQL suite. | Every tenant-owned source, mapping, run, and observation relationship carries `organization_id`; composite relationships and RLS preserve tenant scope. |
| Metric mapping and normalized ingestion | PASS | Ran `stage4c_mapping_ingestion.sql` plus unit tests for field access, direct values, differences, count, average, median, percentage, ratio, min, max, and duration behavior. | Mappings reject arbitrary code and unsafe provider paths. Raw provider records are discarded after bounded normalization. |
| Idempotency and provenance | PASS | SQL replayed deterministic provider observations and asserted stable idempotency keys and source/mapping attribution. | Duplicate observations do not create duplicate measurements; each retained observation remains traceable to its source and mapping. |
| Credential encryption and isolation | PASS | Unit tests exercised AES-256-GCM context binding, tampering, and invalid-key failures; live security SQL queried credential storage as authenticated roles. | `MEASUREMENT_SOURCE_ENCRYPTION_KEY` is a production-only Vercel secret. The private credential table has RLS enabled with no client policy; provider credentials remain service-only. |
| Incremental cursor isolation | PASS | Live security SQL attempted authenticated cursor access; HubSpot adapter tests resumed from a private per-object cursor. | Cursor state is held in the private schema and is unavailable to browser roles. Current HubSpot synchronization is append-oriented; mutable-record reconciliation needs a later search/webhook strategy. |
| Scheduler authorization | PASS | Production request without a credential returned `401`; one request with the in-memory production `CRON_SECRET` returned `200` and `{ok:true, claimed:0, succeeded:0}`. | Zero pull sources were due, so this proves scheduler authentication and claiming, not a live provider fetch. |
| Retry and failure classification | PASS | Unit and SQL tests exercised bounded transient retry plus permanent authentication, authorization, mapping, and configuration failures. | Permanent failures stop automatic scheduling and require operator repair; client-safe status does not reveal provider details. |
| HubSpot reference connector contract | PASS | Unit tests used bounded fixture responses for selected properties, pagination, cursor continuation, authorization failure, rate limiting, and record non-retention. | Uses the date-versioned CRM objects API with scoped Bearer authentication and a bounded object allowlist. |
| Live HubSpot connection and sync | NOT TESTED | No HubSpot Service Key or client portal was authorized during this stage. | A read-only scoped Service Key, source registration, mapping, initial synchronization, and reconciliation against the source portal remain required before claiming live HubSpot connectivity. |
| Existing n8n measurement compatibility | PASS | Reran `stage3a_workflow_observability.sql`, `stage4a_metric_ingestion.sql`, and authenticated production browser acceptance. | Atlantic Operations Group displayed `Test Email Agent` as healthy with one active `Email processing duration` mapping and its latest authenticated record. Existing push ingestion remains compatible. |
| Cross-tenant and suspended-user isolation | PASS | Live rollback security SQL switched JWT subjects across tenants and to a suspended membership. | Foreign and suspended users received no source, mapping, credential, cursor, or run access; unauthorized writes were rejected. |
| Client Impact trust states | PASS | Authenticated production browser acceptance at `/impact`. | Verified realized value remained pending with zero verified periods; estimated annual value, illustrative assumptions, source health, evidence status, and measurement dates were visibly distinct. Unverified values were not presented as actual results. |
| Internal source-management UX | PASS | Authenticated production browser acceptance at `/internal/data-sources` for Delaro Systems and Atlantic Operations Group. | Tenant selector, draft-source form, source summary, health, mappings, and sync-history controls rendered. No credential value was exposed. |
| Mobile acceptance | PASS | Browser viewport set to 390 × 844 for Impact and internal Data Sources; inspected navigation and document dimensions. | Both pages had `documentWidth=379` inside a 390px viewport with no page-level horizontal overflow; mobile navigation opened and remained keyboard/AX discoverable. |
| Browser console | PASS | Read production browser error logs after desktop and mobile acceptance. | No browser console errors were recorded. |
| Unit suite | PASS | `npm test` in a clean checkout. | 69 passed, 0 failed. |
| TypeScript | PASS | `npm run typecheck` in the same clean checkout. | Exit code 0. The live Documents workspace separately exhibited a file-provider stall, so the clean checkout is the authoritative result. |
| Production build | PASS | `npm run build` in a clean checkout with the configured public Supabase environment, followed by Vercel's Node 24 build. | Next.js 15.5.29 generated 38 routes, including `/internal/data-sources` and `/api/measurement-sources/sync`. |
| SQL regression suites | PASS | Executed `pilot_rls.sql`, `stage3a_workflow_observability.sql`, `stage4a_metric_ingestion.sql`, `stage4b_economic_impact.sql`, `stage4c_measurement_sources.sql`, `stage4c_mapping_ingestion.sql`, `stage4c_sync_health.sql`, and `stage4c_security_hardening.sql`. | All assertions passed against the connected project; test fixtures rolled back. |
| Vercel production deployment | PASS | Git deployment, redeployment after secret rotation, production HTTP smoke, authenticated scheduler call, and runtime error scan. | Source deployment for commit `12d808c5ba804b2c534c511a47cfdc72d640c16b` reached `READY`; final production redeployment `dpl_CXWXD4yrsyQbdXmf9BLvSjLTNZxF` reached `READY`; `/login` returned `200`; the internal route redirected unauthenticated access; no error/fatal runtime logs appeared in the checked 15-minute window. |

Applied Stage 4C migrations:

- `stage4c_measurement_sources`
- `stage4c_measurement_source_indexes`
- `stage4c_metric_mappings_and_ingestion`
- `stage4c_workflow_source_trigger_fix`
- `stage4c_mapping_indexes`
- `stage4c_sync_health_and_retries`
- `stage4c_sync_claim_conflict_fix`
- `stage4c_manual_sync_rpc_fix`
- `stage4c_security_and_connector_hardening`

Stage 4C release limitations and follow-up:

1. Complete a genuine HubSpot sync with a least-privilege Service Key and reconcile the resulting observations against the source portal.
2. The current Vercel Hobby plan permits only daily cron execution. Production is scheduled for 06:15 UTC; tighter freshness requires Vercel Pro or an external scheduler authenticated with `CRON_SECRET`.
3. HubSpot cursoring is append-oriented. Record updates, deletions, and historical backfill need an explicit search, webhook, or bounded re-scan design before those cases are promised.
4. Add operator-facing backfill controls and external alert delivery for repeated source failures. Current failure state and sanitized summaries are visible internally, but alerts are not pushed outside Delaro.
5. Enable Supabase leaked-password protection and retain the documented client-safe `get_client_workflow_monitoring` `SECURITY DEFINER` review.
6. `npm audit --omit=dev` still reports one moderate Next.js advisory path and one high PostCSS advisory. The automated remediation is a semver-major Next.js 16 upgrade and was not introduced during this focused stage.

## Stage 5A operational intelligence — 27 November 2026

Stage 5A adds deterministic signal detection over authenticated workflow telemetry, verified measurements, and source-health records. It does not use an LLM to create anomalies and does not automate diagnosis, opportunity creation, remediation, or financial claims.

| Control or journey | Result | Actual verification | Evidence / limitation |
| --- | --- | --- | --- |
| Tenant-owned intelligence schema | PASS | Applied `stage5a_operational_intelligence` and `stage5a_publication_guard`; executed the dedicated rollback SQL suite. | Rules, signals, private details, events, and evaluations are organization-scoped with RLS, explicit grants, composite relationships, and application/database guards. |
| Cross-tenant and suspended-user isolation | PASS | SQL switched authenticated JWT subjects across tenants and to a suspended membership. | Foreign and suspended users could not read or mutate the tenant's signal records. |
| Client/internal field separation | PASS | SQL queried public and private intelligence records as internal and client roles. | Client roles received published signal summaries only; internal details and evaluator diagnostics remained private. |
| Evaluator-managed field immutability | PASS | SQL attempted authenticated direct changes to detector-owned signal values and identities. | PostgreSQL rejected the mutations while preserving authorized lifecycle controls. |
| Publication integrity | PASS | SQL tested reviewed publication attribution and attempted automatic publication on business signals. | Reviewer membership is database-derived; automatic publication is limited to high-confidence infrastructure source-health signals. |
| Deterministic detection and suppression | PASS | Node tests covered median/MAD/IQR, metric direction, target breach, workflow failure rate/duration, sample guards, incompatible data, stale sources, severity, identity, and hysteresis. | Insufficient, incompatible, and stale business evidence does not create a signal. |
| Event-triggered evaluation | PASS | Code-path review plus live production evaluation records from authenticated workflow/metric events and scheduled source synchronization. | Evaluation is bounded and advisory; ingestion is not rolled back if evaluation fails. Production held 8 rules and 15 evaluations at verification time. |
| Signal deduplication and audit lifecycle | PASS | SQL asserted one deterministic identity and exactly-once lifecycle/activity events; Node tests exercised recovery and reopen behavior. | Repeated evaluations update the current signal; append-only audit records preserve state changes. |
| Client-safe operational attention | PASS | Local production-build browser smoke at desktop and 390 × 844 across internal Intelligence, client Attention, and signal detail. | Plain-language evidence, relationships, history, empty states, and responsive layouts rendered without page-level overflow. Demo records were labeled illustrative. |
| Conservative economic context | PASS | Loader/evaluator review plus formatting tests. | Only active, client-visible, aggregation-approved models and latest verified realized snapshots are associated. Streams are not summed and no causal loss is inferred; missing verification reads `Verified value pending`. |
| Live Test Email Agent evidence threshold | PASS | Production evaluation audit plus read-only current/reference terminal execution query. | Two current samples versus a five-sample minimum persisted `insufficient_data` with `minimum_samples`; zero signals existed, so no anomaly was invented. See `docs/stage5a-operational-intelligence.md`. |
| SQL integration suite | PASS | Executed `supabase/tests/stage5a_operational_intelligence.sql` against `qxebrulkxkdvovleoqao`. | Tenant isolation, suspension, privacy, immutable evaluator fields, publication, deduplication, and exactly-once activity assertions passed; fixtures rolled back. |
| Unit suite | PASS | `npm test` in the clean Stage 5A checkout. | 84 passed, 0 failed, including detection, formatting, empty-state, and mobile-layout coverage. |
| TypeScript | PASS | `npm run typecheck` in the same checkout. | Exit code 0. |
| Production build | PASS | `npm run build` with the configured public Supabase environment. | Next.js 15.5.29 compiled successfully and generated 40 routes, including internal Intelligence and client Attention detail. |
| Design audit | PASS | Impeccable detector and responsive browser review. | Detector returned no findings; no design suppression was added. |

Applied Stage 5A migrations:

- `stage5a_operational_intelligence`
- `stage5a_publication_guard`

Stage 5A release limitations and follow-up:

1. Observe one real production dataset crossing the configured sample and persistence thresholds. The evaluator is live, but the current evidence correctly produces no signal.
2. Increase pull-source scheduling frequency if the pilot requires sub-daily source-health detection; the current Vercel plan runs the scheduled source job daily.
3. Keep diagnosis, constraint/opportunity creation, client publication of business signals, and remediation human-reviewed in Stage 5B.
4. Enable Supabase leaked-password protection and retain the existing Auth, dependency, live HubSpot, and document-governance blockers above.

## Stage 6A.1 pilot-readiness hardening — 6 December 2026

This pass hardens the existing Stage 6A system and records the first real pilot evidence. It does not add Stage 6B actions or any client-system mutation.

### Architecture complete

| Control | Classification | Actual verification | Result |
| --- | --- | --- | --- |
| Lifecycle-aware client alert copy | Integration tested | Applied `stage6a1_client_alert_copy`; SQL tested opened, reopened, recovery-observed, resolved, and severity-changed copy. | PASS. Resolved copy no longer reuses stale investigating language. |
| Reviewed update precedence | Integration tested | SQL inserted a matching published client update and asserted it took precedence over generated copy. | PASS. |
| Client-data minimization | Integration tested | SQL asserted internal diagnostics were absent from client alert content. | PASS. The helper reads only client-safe incident fields and reviewed published updates. |
| Alert deduplication and delivery safety | Integration tested | Stage 6A alert SQL tested queue replay, atomic claim, bounded delivery state, provider audit, and tenant isolation. Unit tests cover provider idempotency keys and secret redaction. | PASS. |
| Baseline attribution trigger | Integration tested | The full regression exposed an invalid `ingestion_method` reference when the shared trigger ran on `metric_baselines`. Applied `stage6a1_measurement_attribution_trigger` and reran every SQL suite. | PASS. Attribution now branches safely by table. |
| Scheduler endpoint authorization | Integration tested | Production smoke exposed and fixed a middleware omission that redirected the incident worker before its Bearer-secret check. The exact endpoint is now allowlisted to reach its own authentication; broad `/api/*` bypass remains forbidden. SQL covers duplicate invocation, escalation timing, cross-tenant processing, and retry safety. | PASS after fix. Unauthenticated production invocation reaches the worker and returns `401`; authorized production invocation was not repeated because the secret is unavailable locally. |
| Document tenancy controls | Integration tested | `pilot_rls.sql` passed; live inspection confirmed a private 10 MB bucket with a type allowlist and authenticated policies for tenant upload, registered download, and controlled cleanup. | PASS for storage isolation. Retention, malware scanning, and deletion procedures remain open. |
| Supabase migrations | Live production accepted | Listed the connected project's migration history after application. | Both Stage 6A.1 migrations are applied. |
| Full SQL regression | Integration tested | Executed 14 rollback suites: pilot RLS; Stage 4A, 4B, and all Stage 4C suites; Stage 5A, 5B, and 5C; Stage 6A lifecycle, recovery, alerting, and learning. | PASS; every fixture rolled back. |
| Unit suite | Unit tested | Ran `npm test` after both migrations and documentation updates. | PASS: 118 passed, 0 failed. Existing module-type warnings are informational. |
| TypeScript | Unit tested | Ran `npm run typecheck`. | PASS: exit code 0. |
| Production build | Integration tested | Ran `npm run build` with the authorized local Supabase public environment loaded without printing or copying secret values. | PASS: Next.js 15.5.29 generated 46 routes. |
| Production deployment | Live production accepted | Git-backed Vercel deployment `dpl_AEjGo81fEPYXRy17yzMkFuLpvstu` reached `READY` from application commit `9dc65fd8a1f8b09f7a9aadeb978d90444985ad25` and received the canonical production alias. | PASS. `/login` returned `200`; `/internal/incidents` returned `307` to login; unauthenticated `/api/incidents/alerts` reached its own guard and returned `401`. |
| Public login and mobile smoke | Live production accepted | Browser-tested the canonical deployment at 390 × 844 and default desktop sizing. | PASS. Login rendered labeled email/password controls, five keyboard-focusable actions, and no page-level horizontal overflow (`documentWidth=390`, `viewportWidth=390`). |
| Authenticated browser smoke | Not yet live accepted in this pass | No authenticated test session or client-only credentials were available. Existing Auth, role, callback, and suspension tests passed in the unit/SQL suites. | Pending an internal and client-only production browser regression after leaked-password protection is enabled. |

### Live accepted

| Capability | Classification | Actual evidence | Result |
| --- | --- | --- | --- |
| Test Email Agent telemetry | Live production accepted | Atlantic Operations Group has 38 authenticated execution records: 36 successful and 2 failed. Latest record is n8n execution 2156 from 10 December 2026 at 09:32 ET. | Workflow transport and tenant attribution are live. |
| Controlled failure transport | Controlled internal accepted | Two failure records came from the documented isolated failure harness and n8n error reporter. | Failure reporting works; this is not evidence of a normal-production business failure. |
| Real business measurement instrumentation | Live production accepted; baseline not yet live accepted | The Test Email Agent captures UTC start at `Normalize Incoming Email` and UTC completion after Gmail draft creation plus validated-audit persistence. Executions 2153–2156 produced four representative observations with matching boundaries, versions, sources, and identities. Production contains 4 representative, 0 controlled, 12 synthetic, and 0 verified observations; source status is healthy. | Outcome B remains correct: real measurement and source freshness are live, while 4 samples remain below the configured candidate floor of 5. |
| Stage 5A signal | Not yet live accepted | Production contains no qualifying real metric evidence for this pilot. | **No real signal crossed configured thresholds during the pilot window.** |
| Stage 5B constraint | Not yet live accepted | Production contains no eligible trusted signal cluster. | **No real constraint candidate was eligible.** |
| Stage 5C investigation/recommendation | Not yet live accepted | No human-confirmed real constraint exists. | No production investigation or recommendation was eligible. |
| Stage 6A incident | Not yet live accepted | Production contains no eligible incident. | **No production incident was eligible.** |
| Improvement, result, and economic value | Not yet live accepted | No evidence-backed recommendation, approved intervention, real baseline, or verified result exists. | No implementation outcome or ROI is claimed. |

See `docs/first-live-pilot.md` for the full evidence chain and rerun criteria.

### Remaining blockers

1. **Real measurement baseline:** Real business-boundary instrumentation, source freshness, and four-sample n8n reconciliation are live accepted. Four eligible representative samples remain below the configured minimum of five, so candidate generation, evidence review, and human baseline verification remain pending. Do not use the 12 retained synthetic checks for Stage 5 intelligence or value realization.
2. **Email delivery:** `RESEND_API_KEY` and `INCIDENT_ALERT_FROM_EMAIL` are absent from Vercel production. Add an authorized Resend secret and verified sender, redeploy, and run one internal-only delivery test. Verify provider reference, delivered state, audit history, retry deduplication, and log redaction. **Live email delivery acceptance pending.**
3. **Scheduler frequency:** Vercel Hobby currently runs the incident cycle daily at 06:20 UTC. Production escalation is not five-minute capable. Upgrade to Vercel Pro or configure an authenticated external scheduler against the existing endpoint and `CRON_SECRET`; do not create a second worker architecture.
4. **Leaked-password protection:** The Supabase security advisor still reports this setting disabled. Enable it in Supabase Dashboard under Auth password security, then execute login, password reset/change, invitation, and current-user regression. It was not changed because the dashboard required a fresh interactive sign-in.
5. **Client-only acceptance:** Client publication and privacy pass integration tests, but no client-only credentials were available for this production browser run. Repeat using a real client-only identity after reviewed production data is available.
6. **HubSpot:** No authorized HubSpot service credential was available. Live authentication, source identity, pagination, cursor persistence, update-aware behavior, normalization, and observation acceptance remain not tested.
7. **Documents:** Storage tenancy is accepted, but retention, malware scanning, deletion/recovery, and a real client upload/download browser journey need operating approval before sensitive files are accepted.
8. **Dependencies:** `npm audit` reports 0 critical, 1 high, and 1 moderate advisory. Both paths are the PostCSS version nested under Next.js 15.5.29; npm's available remediation is the semver-major Next.js 16.5.0 upgrade. Exposure is limited to build-time processing of repository-controlled styles, so this focused pass did not introduce a framework major. Record a formal risk acceptance or schedule the upgrade with full regression.

### Pilot-readiness checklist

| Item | State |
| --- | --- |
| Auth architecture and role boundaries | Integration tested; leaked-password control and live client-only regression pending |
| Incident alert copy | Integration tested and applied live |
| Alert email | Architecture complete; provider configuration and live acceptance pending |
| Incident scheduler | Authenticated and idempotent architecture; production frequency remains daily |
| Workflow connection | Live production accepted |
| Measurement source | Healthy; first representative real-duration observation accepted |
| Metric mapping | Integration tested |
| Real baseline | Not established |
| Client account | Live client-only browser acceptance pending |
| Security blockers | Explicitly listed above |
| Overall live acceptance | Outcome B: real measurement live and source healthy; verified baseline pending sufficient representative activity |

## Stage 6A incident management and operational response — 5 December 2026

Stage 6A adds governed incident response above the existing Stage 5 signal system. Incidents coordinate human ownership, response, recovery, reviewed communication, and learning. They do not execute remediation or modify client systems.

| Control or journey | Result | Actual verification | Evidence / limitation |
| --- | --- | --- | --- |
| Stage 5C tradeoff completeness | PASS | Node and live rollback SQL compared fully reviewed, partial, unknown, and no-intervention options. | Missing or unknown required dimensions remain explicit, carry no zero-burden score, cannot outrank complete options, and cannot become Recommended. |
| Incident lifecycle and ownership | PASS | Live rollback SQL exercised Open → Acknowledged → Investigating → Mitigating → Monitoring → Resolved → Closed. | High/Critical records require an active internal owner; lifecycle timestamps and actor-attributed append-only events were asserted. |
| Tenant and role isolation | PASS | SQL switched among internal, client, foreign-tenant, and suspended JWT subjects and attempted cross-tenant links. | Client roles read only publication projections; internal details, notes, reviews, runbooks, and cross-tenant records remained inaccessible. |
| Service-role review boundary | PASS | SQL attempted direct service-role incident mutation and human-review mutations. | Direct incident writes are privilege-revoked; automation can only record evidence and perform the narrow monitoring/resolution RPC. It cannot create, close, publish, or impersonate a human reviewer. |
| Signal deduplication and recurrence | PASS | Live SQL repeatedly opened the same reviewed signal condition, resolved it, and reintroduced it within the configured recurrence window. | One active stable identity was retained; repeated telemetry did not create duplicates; recurrence reopened history and incremented its count. |
| Recovery and auto-resolution | PASS | Live SQL recorded distinct recovery evidence through the service-only RPC. | Policy may move an incident to Monitoring or conservatively Resolved after configured evidence; it never auto-closes. |
| Client publication | PASS | SQL published an incident and reviewed update, queried as client, and tested mutation denial. | Client-safe title, summary, severity, status, relationships, dates, and reviewed update are separate from diagnostics and notes. |
| Activity integration | PASS | Lifecycle SQL queried published system events after acknowledgement and resolution. | Only opened, acknowledged, recovery, and resolved milestones are eligible; internal notes were absent. |
| Alert generation and deduplication | PASS | Live SQL generated opened, unacknowledged escalation, and resolved alerts, then replayed source events. | Dedup keys prevented repeat alerts. Internal and client messages remained separate; no external message was sent during tests. |
| Email delivery architecture | PASS | Node tests and live SQL exercised atomic claim, bounded retries, idempotency key, provider outcome audit, and secret redaction. | The Resend adapter is server-only and defers safely when unconfigured. Real email delivery is NOT TESTED until provider variables are supplied. |
| Business hours and escalation | PASS | Live SQL exercised configured unacknowledged timing and channel release behavior. | No timing default is invented. Critical override is rule-controlled; business-hour rules require an explicit timezone/window. |
| Post-incident review gate | PASS | Live SQL attempted to close a significant incident before and after a completed review. | Closure failed before the review and passed after required human-attributed summary, impact, event account, and prevention content existed. |
| Follow-up actions and runbooks | PASS | Live SQL created reviewed follow-up work and informational/approval-required runbook steps. | Runbooks are internal guidance only, reject common embedded-secret patterns, and contain no execution path. |
| Response-time metrics | PASS | Unit tests calculated acknowledgement, investigation, mitigation, resolution, and closure durations independently. | Missing milestones remain pending rather than inferred. |
| Unit suite | PASS | `npm test`. | 118 passed, 0 failed. Existing Node module-type warnings remain informational. |
| TypeScript | PASS | `npm run typecheck`. | Exit code 0. |
| Stage 5 regression SQL | PASS | Re-ran Stage 5A, 5B, and 5C live rollback suites. | Signal, constraint, investigation, recommendation, audit, privacy, and human-review assertions all passed; fixtures rolled back. |
| Stage 6 SQL integration | PASS | Ran lifecycle, signal/recovery, alert, and post-incident learning suites. | All four passed against `qxebrulkxkdvovleoqao`; fixtures rolled back and no external alert was sent. |
| Responsive UI | PASS | Local demo browser review at 1440 × 1000 and 390 × 844 plus accessibility-tree inspection. | Internal register/detail and client Operational Health/detail rendered without page-level overflow. Demo incident content was explicitly labeled illustrative. |
| Design audit | PASS | Ran the Impeccable detector once and performed an in-thread fallback finish review. | Detector returned no findings. One compressed evidence row was corrected and recaptured; no suppression was added. |
| Production build | PASS | `npm run build` with the existing local production environment loaded without printing or copying secrets. | Next.js 15.5.29 compiled and generated 46 pages/routes, including client and internal incident routes plus the alert-cycle endpoint. |
| Vercel production deployment | PASS | Verified Git deployment metadata, authenticated and unauthenticated browser behavior, public aliases, and a bounded runtime scan. | Deployment `dpl_HbtFPDqbu6ZfbcCwDGep4ZSr2GYX` reached `READY` from application commit `b307bbf158c62ea4b07dea2c482cf48fbd238f17`; `/login` returned `200`; protected incident routes redirected unauthenticated requests to login; both the internal incident register and client Operational Health page rendered for the authenticated administrator; zero error/fatal runtime records were returned in the checked 15-minute window. |
| Real production incident | NOT TESTED | Read-only production count query after all migrations. | Zero incidents, zero active High/Critical signals, zero alerts, and zero reviews existed. **No production incident was eligible during acceptance.** |

Applied Stage 6A migrations:

- `stage5c_tradeoff_completeness`
- `stage6a_incident_lifecycle`
- `stage6a_response_event_fix`
- `stage6a_incident_foreign_key_indexes`
- `stage6a_signal_recovery`
- `stage6a_signal_open_invoker`
- `stage6a_alerting`
- `stage6a_alert_foreign_key_index`
- `stage6a_incident_activity`
- `stage6a_alert_delivery_worker`
- `stage6a_service_role_incident_boundary`
- `stage6a_post_incident_learning`
- `stage6a_learning_foreign_key_indexes`

Stage 6A release limitations and follow-up:

1. Configure `RESEND_API_KEY` and `INCIDENT_ALERT_FROM_EMAIL`, verify the sender domain, and execute one controlled email alert before promising email delivery. In-app alerting and the email queue are live independently.
2. The confirmed Vercel Hobby plan runs the incident alert cycle daily at 06:20 UTC. Use Vercel Pro or a five-minute external scheduler authenticated with `CRON_SECRET` before promising rapid escalation; the database timing rules alone do not create scheduler frequency.
3. Observe one naturally occurring, incident-worthy production condition. No production incident was eligible during acceptance, and no workflow was deliberately broken.
4. Enable Supabase leaked-password protection. The existing client-safe `get_client_workflow_monitoring` security-definer warning and intentionally inaccessible private tables remain documented pre-existing findings.
5. Repeat authenticated browser acceptance with a real client-only identity after a client-published production incident exists; the current production dataset has no eligible incident and the authenticated acceptance used the Delaro administrator's internal and client views.
6. Stage 6B may add controlled, human-approved operational actions; Stage 6A runbooks must remain non-executable until that separate safety architecture is approved.

## Stage 5B constraint intelligence — 3 December 2026

Stage 5B connects persistent Stage 5A evidence to the existing process-constraint and opportunity systems through an internal, human-reviewed hypothesis layer. It does not claim causality or automate opportunity creation.

| Control or journey | Result | Actual verification | Evidence / limitation |
| --- | --- | --- | --- |
| Stage 5A persistence semantics | PASS | Unit tests for plateau, stable deterioration, recovery, alternating breach, direction, boundary, evaluation, immediate, and sustained-duration behavior. | Persistent breach counts observations outside the threshold, not monotonic worsening. |
| Tenant-owned hypothesis model | PASS | Applied three Stage 5B migrations plus the Stage 5A persistence migration; ran dedicated live rollback SQL. | Hypotheses, links, evidence, events, and confirmed signal lineage are tenant-scoped with explicit grants and RLS. |
| Internal/client separation | PASS | SQL switched among internal, client, foreign-tenant, and suspended JWT subjects. | Client, foreign, and suspended roles received zero hypothesis, evidence, link, and event rows and could not change review state. |
| Explainable scoring | PASS | Node tests exercised independent evidence, counterevidence, unknowns, source trust, mapping quality, recurrence, and stable clustering. | Signal count alone cannot produce high confidence; economic context does not become a loss claim. |
| Deterministic synthesis | PASS | Node tests grouped related overlapping signals and rejected insufficient, unmapped, untrusted, and non-overlapping inputs. | Analysis is bounded to Stage 5A outputs and mapped context rather than scanning raw history. |
| Duplicate prevention | PASS | Node stable-key test plus live unique-cluster-key assertion. | Reevaluation reuses a hypothesis; duplicate active clusters are rejected. |
| Evidence and audit integrity | PASS | Live SQL attempted evidence mutation and exercised rejected/reopened history. | Evidence is append-only, actor attribution is database-derived, and lifecycle events are preserved. |
| Automated confirmation denial | PASS | Live SQL used the service role to attempt confirmed insert and status update. | Both were rejected; service writers can create or reevaluate candidates only. |
| Human constraint confirmation | PASS | Live SQL moved Candidate → Investigating → Supported, rejected direct confirmation without a formal record, then called the atomic confirmation RPC. | Confirmed constraint retained analyst membership, remained client-private, and received two supporting signal links. |
| Opportunity promotion | PASS | Live SQL called the atomic promotion RPC after confirmation and attempted incomplete and duplicate promotions. | Incomplete and duplicate requests failed. The created opportunity remained private, started in Investigate, retained provenance, and had `estimated_annual_value = NULL`. |
| Existing constraint integration | PASS | Confirmation RPC supports an existing formal constraint and the workspace exposes explicit linking before confirmation. | Reopening a resolved formal constraint remains a separate analyst action. |
| Stage 5A regression SQL | PASS | Re-executed `supabase/tests/stage5a_operational_intelligence.sql` against `qxebrulkxkdvovleoqao`. | Isolation, publication, immutability, deduplication, and lifecycle assertions passed; fixtures rolled back. |
| Stage 5B SQL integration | PASS | Executed `supabase/tests/stage5b_constraint_intelligence.sql` against `qxebrulkxkdvovleoqao`. | Tenant isolation, review lifecycle, immutable evidence, confirmation, provenance, and conservative opportunity assertions passed; fixtures rolled back. |
| Unit suite | PASS | `npm test` in the clean Stage 5B checkout. | 102 passed, 0 failed. |
| TypeScript | PASS | `npm run typecheck` after generated Next.js types settled. | Exit code 0. |
| Production build | PASS | `npm run build` with the existing public Supabase environment loaded without copying secrets. | Next.js 15.5.29 compiled and generated 41 routes including `/internal/intelligence/constraints`. |
| Internal workspace UX | PASS | Local desktop and 390 × 844 browser review plus accessibility-tree inspection. | Evidence, counterevidence, unknowns, score explanation, filters, audit history, and decision boundaries rendered without horizontal overflow. |
| Design audit | PASS | Ran the Impeccable detector once against the changed UI targets. | No findings; no suppression was added. |
| Real production evidence | PASS | Read-only production counts after migrations. | Zero active/acknowledged signals and zero hypotheses. The truthful result is “Insufficient evidence for constraint analysis”; no live diagnosis is claimed. |

Applied Stage 5B migrations:

- `stage5a_persistence_modes`
- `stage5b_constraint_hypotheses`
- `stage5b_signal_synthesis`
- `stage5b_human_confirmation`

Stage 5B limitations and follow-up:

1. Observe a real production signal cluster crossing the configured persistence, trust, mapping, and overlap thresholds before claiming a live diagnosis.
2. Shared-system and cross-process clustering should wait for stronger relationship coverage; current synthesis intentionally favors one mapped process.
3. Dedicated event-sequence visualization and formal-constraint reopening remain analyst-workflow follow-ups.
4. Keep client publication separate, reviewed, and evidence-limited.
5. Stage 5C may organize causal context and draft reviewed recommendations, but must not autonomously confirm causes, prescribe technology, remediate operations, or create financial claims.

## Stage 5C investigation assistance — 4 December 2026

Stage 5C organizes investigation evidence, candidate causal mechanisms, technology-neutral intervention options, and human-reviewed recommendations. It does not autonomously diagnose, approve, remediate, publish client findings, or create financial claims.

| Control or journey | Result | Actual verification | Evidence / limitation |
| --- | --- | --- | --- |
| Stable Stage 5B cluster identity | PASS | Unit tests varied signal order, process step, system, and semantic signal family; repeated reevaluation reused the same identity after evidence temporarily disappeared. | Identity is tenant-, process-, context-, and signal-family-aware. Legacy rows can be adopted once into version 2. |
| Investigation opening and retry safety | PASS | Live rollback SQL opened an investigation from a confirmed constraint and retried the operation. | PostgreSQL derived organization, process, step, system, and actor context; the retry returned the existing investigation. |
| Structured evidence and audit history | PASS | Live SQL created questions, evidence requests, observations, counterevidence, unknowns, and inferences, then attempted mutation. | Evidence and events are append-only. Facts, inferences, and human conclusions use distinct record types. |
| Causal-context boundary | PASS | Unit and SQL tests exercised supported, contradictory, contextual, and unresolved evidence. | Records remain candidate mechanisms; neither code nor schema declares a confirmed root cause. |
| Technology-neutral option comparison | PASS | Synthetic unit coverage and live SQL compared policy, staffing, deterministic automation, AI assistance, system change, and no intervention. | Tradeoffs are explicit and the comparison rule is inspectable; no opaque ranking or technology default is used. |
| Recommendation eligibility | PASS | Unit tests withheld recommendations for conflicting evidence and missing measurement plans; live SQL rejected advancement before required evidence and planning existed. | The selected option must be viable and reviewed, rationale and expected outcome are required, and the simplest reliable intervention must be explained. |
| Human-only recommendation approval | PASS | Live SQL attempted approval with service role and then with an active internal reviewer. | Service-role mutation was rejected by explicit PostgreSQL guards; the human reviewer completed the permitted transition. |
| Tenant and role isolation | PASS | Live SQL switched among internal, client, foreign-tenant, and suspended JWT subjects. | Client, foreign, suspended, and automation identities could not read or mutate Stage 5C review records. |
| Existing lifecycle integration | PASS | Schema and live SQL linked recommendations to existing decisions, initiatives, and implementations. | Stage 5C does not duplicate the platform's approval or implementation systems. |
| Stage 5A regression SQL | PASS | Re-executed `supabase/tests/stage5a_operational_intelligence.sql` against `qxebrulkxkdvovleoqao`. | Existing signal isolation and lifecycle assertions passed; fixtures rolled back. |
| Stage 5B regression SQL | PASS | Re-executed `supabase/tests/stage5b_constraint_intelligence.sql` against `qxebrulkxkdvovleoqao`. | Existing hypothesis, confirmation, and promotion assertions passed; fixtures rolled back. |
| Stage 5C SQL integration | PASS | Executed `supabase/tests/stage5c_investigation_recommendations.sql` against `qxebrulkxkdvovleoqao`. | Investigation, evidence, causal context, option comparison, human approval, audit, and isolation assertions passed; fixtures rolled back. |
| Unit suite | PASS | `npm test` in the clean Stage 5C checkout. | 111 passed, 0 failed. |
| TypeScript | PASS | `npm run typecheck` in the clean Stage 5C checkout. | Exit code 0. |
| Production build | PASS | `npm run build` with the existing public Supabase environment loaded without copying secrets. | Next.js 15.5.29 compiled and generated 43 routes, including Investigations and Recommendations. |
| Internal workspace UX | PASS | Local desktop and 390 × 844 browser review of the full synthetic investigation and recommendation queue. | No page-level overflow; the comparison table remained inside its accessible horizontal region; no console errors were recorded. |
| Design audit | PASS | Ran the Impeccable detector once against the changed Stage 5C UI targets. | No findings and no suppression added. |
| Supabase advisors | PASS | Ran security, health, and performance advisors after the Stage 5C migrations. | No new Stage 5C security or health finding. A focused migration covers every new foreign-key path reported as unindexed; empty production tables now report expected unused-index notices. Pre-existing Auth and client-safe RPC warnings remain documented. |
| Vercel production deployment | PASS | Verified Git deployment metadata and build logs, unauthenticated HTTP behavior, authenticated production browser routes, and a bounded runtime error scan. | Deployment `dpl_CzG5VbRXDtqVHm7dwB7mKkzh2PFw` reached `READY` from application commit `b3bc4c2f51ae64b629bcf422609c9e855df93b91`; `/login` returned `200`; both Stage 5C internal routes redirected unauthenticated requests to login and rendered for the internal administrator; zero error/fatal runtime records were returned in the checked 15-minute window. |
| Real production investigation | NOT TESTED | Read-only production count query after migration. | Production has zero confirmed constraints, zero investigations, zero causal mechanisms, and zero recommendations. The truthful result is “No production investigation is eligible yet.” |

Applied Stage 5C migrations:

- `stage5c_cluster_identity`
- `stage5c_investigations`
- `stage5c_causal_context`
- `stage5c_intervention_options`
- `stage5c_reviewed_recommendations`
- `stage5c_human_review_guards`
- `stage5c_foreign_key_indexes`

Stage 5C release limitations and follow-up:

1. Observe and human-confirm a real Stage 5B constraint before executing a production investigation and recommendation journey.
2. Keep client publication separate and evidence-limited; Stage 5C records remain internal-only.
3. Optional AI assistance remains intentionally unimplemented until a grounded, bounded, reviewable provider path is approved.
4. Enable Supabase leaked-password protection and retain the existing Auth, dependency, live HubSpot, and document-governance blockers above.

## Consultant Action Center · December 12, 2026

Portfolio reads each active internal membership through a bounded, security-invoker RPC. Rollback SQL fixtures cover baseline eligibility, incident precedence, investigation and recommendation review, degraded sources, and denial for client, suspended and foreign memberships. The Atlantic pilot has baseline evidence ready for human review. Production post-change and financial outcomes await supporting records. See [the Action Center rules](consultant-action-center.md).

The signed-in internal browser showed both permitted organizations, opened Atlantic's workflow story and selected measurement workbench, and displayed the candidate-generation control. At 390 × 844 the portfolio's document width matched its content width. The signed-in session was internal only. Client-role, suspended-role and cross-client denials were exercised through PostgreSQL fixtures. The pilot SQL suite also exercises verified realization, implementation underway and post-deployment review using disposable records.

### Workspace analytics

The workspace summary reads authenticated tenant projections and verified period records. The regression suite covers lifetime versus windowed volume, completed-run reliability, signed cumulative movement, pending value, mixed currencies, shared attribution and duplicate workflow names. See the analytics model for publication and evidence criteria. A production account with positive verified periods is still needed to validate the populated financial charts against a client ledger.

## Portal governance and file handling

The [engagement draft pack](portal-agreements.md) and [operating procedure](portal-operations.md) supplement the earlier pilot findings. No agreement was seeded or signed. Legal activation requires client-specific review, authority checks, an external contact channel and approved retention, incident and provider schedules.

- Applied Supabase migrations 20261227042105 and 20261227042106. An authenticated rollback test in `supabase/tests/portal_governance.sql` passed before and after migration using two synthetic organizations. It covers scoped access, personal and designated company responses, version changes, private cases, suspension, pending and clean object reads, protected scan state and holds. Fixtures do not exercise external integrations with real credentials.
- Existing active memberships passed the clearance check without publication. New access requirements take effect only on explicit publication. The review confirmation is an administrator attestation. Legal approval and signature authority require separate verification.
- File downloads require a clean scan. The existing file was preserved pending scanning. A running private scanner, end-to-end upload and download, supervised disposal and backup restoration checks remain release requirements for document handling.
- Run a separate client-only browser exercise for acceptance, denied access and resumption in an authorized test tenant. Assign case monitoring and incident owners, rehearse notification and exit, and verify each provider’s deletion practices. The portal does not deliver legal notices or erase every record automatically.

## Phase 1 · Production hardening · 27 December 2026

**Release remains conditional.** This section supersedes earlier findings for the controls tested below. No customer documents or Auth credentials were copied into the test project.

| Check | Result and evidence |
| --- | --- |
| Database reconstruction | PASS locally. Started isolated Supabase with 88 existing migrations and applied the RPC revision. All 22 rollback suites passed. The workflow value test now creates its own synthetic membership, two successes and one failure. |
| Recovery exercise | PASS locally. Dumped the disposable database to a custom PostgreSQL archive, restored into a separate database with matching local roles using the local Supabase administrator, and reran all 22 suites there. Separately copied the local Storage object to another path and compared the bytes with the fixture. This exercise did not test a hosted snapshot, vendor recovery time or a full storage backup. |
| Client-only browser | PASS on a local production build backed by local Supabase. A synthetic client_user signed in, was redirected away from internal Governance, submitted a private request, saw receipt history, encountered a new synthetic privacy notice, acknowledged receipt, regained workspace access and signed out. A subsequent file visit required login. No binding agreement was signed. |
| Files | PASS locally. Uploaded a harmless PDF through the browser, observed pending status, ran ClamAV and received a browser download event. The packaged worker also cleared the valid fixture and blocked a mismatched file. The single-organization relay also passed the two-tenant exercise below. A single-workspace Mac worker is active. See live acceptance below. |
| Database permissions | PASS. The five reviewed database functions retain tenant checks in private. Public invoker functions preserve the API. Supabase no longer flagged those functions after migration. The two private source tables remain closed to direct client access. |
| Health and alerts | PASS locally for missing-credential denial and the unconfigured-email warning. No live scheduled run, external paging or email receipt has been confirmed. The live database reported a scan backlog and a workflow reporting gap at inspection. |
| Website | Local build, validation and mocked delivery checks passed. Deployed website revision `91629ae` to the project’s Vercel production alias. Chromium at 390 and 1440 px loaded all seven pages plus the privacy request variant without script errors or horizontal overflow. Contact and privacy forms are absent until explicitly enabled with provider settings. Real inbox delivery remains untested. |

### Additional relay acceptance

- Passed TypeScript, production build and 186 automated tests. Reran all 22 SQL suites on isolated local Supabase with the repository migration history.
- Exercised the HTTP relay on local Next.js against disposable Supabase Storage with a synthetic PDF, a mismatched PDF and a second tenant’s PDF. The isolated ClamAV worker reported one clean, one blocked and zero errors. The out-of-scope file remained pending. Authentication with the cron credential failed. A browser-supplied tenant, purge request, changed expiry, cross-tenant result and reused ticket were rejected. Expiration was also covered by a unit test.
- Production initially reported one pending document. After operator approval, the scoped Mac worker scanned it using the isolated ClamAV container. The worker reported one clean, zero blocked and zero errors. A second run returned zero jobs and zero errors. Supabase confirmed zero pending and cleared the scan backlog flag. A request with no credential was rejected with 401 and an authenticated invalid action with 400.
- The user-level scanner runs every five minutes while the Mac is awake, logged in and running Docker Desktop. The daily definition updater exited successfully. Coverage is limited to the configured organization. Sleep, logout or Docker downtime can delay processing. This is not continuous hosted coverage.
- The workflow reporting gap remains open. Confirm real cadence with the workflow owner. Silence alone does not establish a failed execution. External incident email and public collection remain deliberately disabled pending provider setup.

### Before relying on production

1. Arrange continuous [scan coverage](portal-operations.md) for any additional workspace before accepting client uploads there. Verify a hosted synthetic file upload, scan, download and hold workflow in an authorized test tenant.
2. Configure a verified sender, incident and inquiry delivery, rate limiting, outside monitoring and an escalation owner. Confirm that the alert cadence meets client commitments. Test a workflow that intentionally stops reporting.
3. Resolve the Free plan limitation on leaked-password protection. Review recovery, operator access, external backup coverage, independent object retention, approved recovery time and recovery point. Rehearse a hosted restore to an isolated environment before launch.
4. Confirm website domains and a monitored public contact channel before enabling collection. Finalize the agreement set, retention rules and contacts with counsel. Repeat client acceptance with an authorized non-administrator on a hosted test tenant.
