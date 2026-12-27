# Client privacy and security operations

Use with the [draft pack](portal-agreements.md). Assign named staff and deputies for service delivery, privacy, security, counsel and the client before starting an engagement. Maintain actual contacts, approved schedules, jurisdiction determinations and evidence in a restricted register outside Git. This procedure does not activate a staffed hotline, automated notification or a contractual service level.

## Onboarding and changes

1. Identify contracting parties, authorized representatives, jurisdictions of affected people, applicable sectors and client requirements. Where a public body is involved, review public records, archives, accessibility, procurement, data location and incident clauses before accepting its information. Review workforce monitoring and AI rules for the actual tasks.
2. Walk the data from collection to disposal. Include provider logs, model prompts, n8n execution history, reporting events, support communication, files, backups, email and any exports. Verify each provider’s terms, processing regions, transfer arrangements, onward providers, retention controls and deletion procedure. Keep unnecessary content out of telemetry. Verify account recovery, least privilege and the approval path in a test workspace.
3. Approve an accessible external privacy address, incident channel, retention schedule, scope and agreement set with counsel. Notify affected users under the agreed change process before publishing. Obtain signatures and retain executed copies separately where required.
4. In Internal → Governance verify the selected client. Paste final plain text, give it a unique version and select the audience. A reference version requires no response. Individual terms and AI rules require personal agreement. A privacy response only acknowledges receipt. Company documents require a specific active client administrator who separately confirms authority. Type APPROVED only after sign-off. The field records an operator assertion, without verifying legal review.
5. Only the most recently published version of each kind controls access. Publishing takes effect immediately. One active statement of work per workspace is supported. Consolidate concurrent schedules or keep them in separate signed instruments. Keep billing details and sensitive company information out of individual documents. Other client administrators can read company versions. Assign a replacement signer through a new approved version if needed. Check pending responses and preserve prior receipts.
6. Sign in as an authorized test client and confirm /account/legal, account security, workspace selection and sign-out remain usable. Confirm access to the agreed workspace after acceptance. Old versions and receipts remain readable to permitted members. For a correction, preserve the original and publish an approved successor. Never manufacture a receipt. A new reference version of individual terms releases that requirement, so treat it as a material change.
7. Add equivalent access checks to future business tables, storage policies and privileged RPCs. Policies apply to authenticated accounts. Machine ingestion, privileged jobs, authentication and organization selection have distinct access paths. Gate human decisions separately from terms.

## Requests and retention

Check each client’s Governance queue every working day and after any report. Provide an external channel for locked-out users and urgent matters. Log receipt time, applicable deadlines, required notices, reviewer, verification method, source systems, decision, completion evidence, appeal route and follow-up deadline in the private case register. Do not put identity documents, credentials or sensitive subject data into status messages. Replies are visible to the requester.

Verify identity and authority proportionately. Route processor requests to the responsible client when appropriate. Check holds and third-party rights. For access or export, scope queries by organization and verified subject, include vendor-held copies where required, redact other people’s data, have a second person review the export and deliver by an authenticated expiring method. Record delivery and remove temporary copies. Correct the source and downstream copies where appropriate. For objections, pause disputed uses where required. For deletion, reconcile each system, record lawful exceptions and confirm results before marking a case resolved. A status change alone does not carry out an export or erasure. Explain refusals and applicable review rights.

| Record group | Review trigger | Responsible action |
| --- | --- | --- |
| Accounts, membership and credentials | Role change or exit | Access owner disables unnecessary access immediately and reviews other tenants before altering a shared identity |
| Files, evidence and exports | Purpose fulfilled, review date, request or exit | Records owner checks holds, returns agreed copies, removes and separately authorizes purge |
| Workflow events, metrics and provider execution history | End of reporting purpose or engagement | Operations verifies aggregation needs and provider-specific expiry or deletion |
| Terms, receipts, audit and case history | Closure, contract expiry, claim or hold release | Counsel sets justification, limited-access archive and review or disposal date |
| Logs, backups and disaster recovery copies | Approved expiry cycle or restoration | Security verifies expiry and reapplies deletion records before restoring access |

Before collection, assign each group a documented purpose, legal basis where relevant, approved period, start event, maximum deletion window, owner, backup cycle and exceptions. Review unset dates as well as due dates. A hold suspends disposal until authorized release. New document controls only manage registered client files. Other records, including immutable application histories, require separate authorized retention and minimization work. Record the first scheduled review and repeat after changes.

## Private file worker

Use an isolated, patched, access-controlled worker in an approved region with restricted networking and temporary storage. Never use a browser, public runner or third-party scanning service for client files. Prefer the single-organization relay below. Install Node 22 or later and a maintained ClamAV with clamscan on PATH and signatures refreshed by freshclam, or use the isolated Docker adapter. Restrict access to the job, keep its environment out of logs and rotate on exposure. The Vercel web deployment does not install a ClamAV daemon.

- Schedule `node scripts/scan-queue.mjs` as a single non-overlapping job. Test with harmless fixtures in a disposable tenant. Confirm pending download denial, a clean file, rejected mismatched content, an unavailable scanner and a blocked file. Monitor failure exit status, oldest pending age, blocked counts and signature age. Any scanner error leaves the file pending. File signatures check basic type only. Office formats share a ZIP signature. A clean scan cannot guarantee safety.
- For the existing backlog, verify the scanned count and browser download. Investigate mismatches privately. Reconcile storage objects lacking metadata after interrupted uploads using the Storage API and an approved disposal process. Do not delete storage catalog rows manually.
- A Delaro administrator records a reason for each review date, hold, release, removal, restoration and purge decision. Removal blocks new downloads. Previously issued app links can remain usable for their short lifetime. Before permanent disposal, verify identity, tenant, export completion, hold status and second-person approval externally. Queue only approved files by typing PURGE. Treat queuing as irreversible. A queued file cannot be restored or put on hold through the interface.
- Only a separate privileged host with npm ci, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY can use the original all-tenant worker. Its service key bypasses RLS. Inspect the entire queue across all tenants before running `node scripts/document-worker.mjs --purge` separately. It handles every queued object. Verify object absence, completion timestamps and the provider’s backup cycle. The metadata tombstone and decision history remain. Reconcile interrupted runs before retrying. Never automate purge based only on age.

## Incident response

The receiver immediately escalates suspected disclosure, incorrect tenant access, compromised credentials, harmful automation or missing telemetry to the incident lead through the private emergency channel. Record the earliest known awareness time in UTC and preserve relevant evidence with access and custody history. Identify affected workspaces, time range, record categories, approximate scope, recipients, potential harm and operational impact. Distinguish suspicion from confirmed facts.

Contain the specific exposure, suspend affected processing, invalidate affected sessions or credentials and arrange manual fallback. Preserve logs and engage affected providers. Counsel and the privacy lead identify notification duties by role, contract and jurisdiction, including start times, deadlines, required recipients and exceptions. Track each clock independently. Do not wait for a completed investigation where preliminary notice is due.

Communicate verified facts, uncertainties, likely effects, mitigation, recommended precautions, contact and next update through approved channels. Record decisions, recipients, delivery evidence and reasons for any delay. Test restoration, isolation, replay safety, approval controls and monitoring before resuming. Document root cause, corrections, owners, deadlines and a repeat exercise. Use the [FTC breach response guide](https://www.ftc.gov/business-guidance/resources/data-breach-response-guide-business) as an operational reference.

## Exit checklist

Verify termination authority separately. Confirm export and delivery before closure, obtain independent approval, and check the selected workspace. A client or Delaro administrator can open an offboarding case. A Delaro administrator can confirm CLOSE ACCESS for an open case. This suspends the workspace’s client memberships, disables its measurement sources and revokes active reporting credentials in one transaction. It leaves staff access, shared Auth identities, other workspaces and stored records intact.

Independently stop external workflows, revoke OAuth grants and vendor secrets, review invitations and pending jobs, remove external shares and alert recipients, reconcile active sessions and revoke remaining staff access when appropriate. Confirm imports have stopped and test denied access. Complete retention decisions, record residual backups and exceptions, and send the closure record through the approved external channel. Do not rely on a suspended user being able to view the case.

## Operating the isolated scanner

The repository includes a tested alternative to installing ClamAV on the host. Use a dedicated private Linux worker with Docker, an approved region, restricted access and Node dependencies installed from the lockfile. This adapter pins an amd64 ClamAV image by digest. Both scripts must use the same reviewed image. Schedule signature updates separately from scans. Only the updater needs internet access to the signature service.

Run the following from the checkout. Use independent job environments. The signature updater should receive no Delaro credentials.

```sh
scripts/clamav/update
```

### Single-organization relay

1. Confirm the approved host, tenant UUID and operator. Generate an independent 32-byte random secret using the secret manager. Treat it as access to all pending documents in that tenant and the authority to clear them.
2. On the portal set DOCUMENT_SCAN_ORGANIZATION_ID and sensitive DOCUMENT_SCAN_SECRET. Keep the existing CRON_SECRET on the server for ticket signing. Redeploy. Missing configuration rejects access. The relay never accepts a tenant ID or file path from the worker.
3. Give the Node worker only DOCUMENT_SCAN_PORTAL (the HTTPS portal origin), SUPABASE_URL (the HTTPS project origin) and DOCUMENT_SCAN_SECRET. Keep the service role and cron secret off this host. Use a restricted environment file or secret store. Never log headers, download URLs or request bodies. Ensure previous deployments cannot be accessed with retired keys when rotating or revoking a worker.
4. Run the command below. The worker fetches one pending file at a time using a 60-second Storage URL. A three-minute signed ticket binds the result to the document and its revision. The portal accepts only clean or blocked results and requires the same pending revision at update time. Removed or superseded jobs require a fresh check. The relay has no purge action.
5. Verify the count-only summary and exit code. Any errors require investigation. For containment, stop the job, revoke its access to secrets and rotate the worker secret on the server. Redeploy and retire old deployments. Check the scan history before releasing files.

The Docker scanner receives bytes over stdin, read-only definitions and temporary scratch space. It has no network. The Node worker needs the portal and Storage origins. The relay script uses Node built-ins only.

```sh
PATH="$PWD/scripts/clamav:$PATH" node scripts/scan-queue.mjs
```

Schedule a single non-overlapping scan job, for example every five minutes. Refresh definitions daily and alert the operator for failures or queue age above an hour. A scanner fault leaves files pending. A type or file signature mismatch blocks release. Test both cases with synthetic fixtures before directing a worker to a live project. Never attach a Docker socket to the portal or schedule the purge command. Track image maintenance separately from signature updates.

## Daily operational check

The Vercel schedule in vercel.json requests /api/health daily. The endpoint requires the server scheduler bearer secret. An unauthenticated request must return 401. Keep the secret confined to the trusted scheduler. A 503 with fixed problem codes indicates something needs attention. The response omits tenant names, file paths and customer counts. Review function failures and missing invocations through a separately configured operator alert. This check cannot detect its own absence.

| Code | Operator response |
| --- | --- |
| auth_unavailable or database_unavailable | Check the provider and project configuration. Verify sign-in and a scoped read before declaring recovery. |
| incident_email_unconfigured | Set the verified sender and provider secret. Run an authorized delivery exercise and check the recipient inbox. A provider message ID proves provider acceptance only. |
| scan_backlog | At least one registered, unremoved file is still pending after an hour. Check the private worker and signature freshness. |
| reporting_gap | At least one previously connected active or failed production workflow in an active organization has no received event within 24 hours. Compare the expected cadence with the source execution history. Intentional inactivity and lost telemetry can look alike. Do not infer a failed execution from silence alone. |

The measurement sync and incident jobs return a non-success status when claimed operations do not finish successfully or alert delivery is deferred. Inspect their stored outcomes before retrying.
