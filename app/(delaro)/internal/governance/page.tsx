import Link from "next/link";
import { requireInternalUserContext } from "@/lib/auth/context";
import { getClientAdministration } from "@/lib/data/client-administration";
import { governanceRecords } from "@/lib/governance/data";
import { labels, latestVersions, receiptFor } from "@/lib/governance/policies";
import {
  Fields,
  Notice,
  DocumentText,
  CaseHistory,
  when,
} from "@/components/governance/records";
import { submitGovernance } from "@/app/(auth)/account/legal/actions";
import { createClient } from "@/lib/supabase/server";

async function Files({ org }: { org: string }) {
  const db = await createClient();
  if (!db) throw new Error("Workspace unavailable");
  const [{ data: files }, { data: history }] = await Promise.all([
    db
      .from("client_documents")
      .select(
        "id,file_name,review_on,scan_status,held,removed_at,purging,purged_at",
      )
      .eq("organization_id", org)
      .order("review_on", { nullsFirst: true })
      .throwOnError(),
    db
      .from("document_lifecycle")
      .select("id,document_id,action,reason,created_at")
      .eq("organization_id", org)
      .order("created_at", { ascending: false })
      .throwOnError(),
  ]);
  return (
    <section>
      <h2>File retention</h2>
      <p>
        Review dates prompt a decision. Files remain in storage until a separate
        purge job runs. Holds prevent removal and purge.
      </p>
      {!files.length && <p>No files in this workspace.</p>}
      {files.map((f) => (
        <details key={f.id}>
          <summary>
            {f.file_name} ·{" "}
            {f.purged_at
              ? "Purged"
              : f.purging
                ? "Purge queued"
                : f.removed_at
                  ? "Removed"
                  : f.scan_status}
            {f.held ? " · On hold" : ""}
            <small>
              {f.review_on ? "Review by " + f.review_on : "Review date unset"}
            </small>
          </summary>
          {!f.purged_at && !f.purging && (
            <form action={submitGovernance}>
              <Fields op="file" org={org} admin />
              <input type="hidden" name="doc" value={f.id} />
              <label>
                Action
                <select name="operation" required defaultValue="">
                  <option disabled value="">
                    Choose an action
                  </option>
                  <option value="review">Set review date</option>
                  {f.held ? (
                    <option value="release">Release hold</option>
                  ) : (
                    <option value="hold">Place legal hold</option>
                  )}
                  {f.removed_at ? (
                    <option value="restore">Restore</option>
                  ) : (
                    !f.held && (
                      <option value="remove">Remove from shared files</option>
                    )
                  )}
                  {f.removed_at && !f.held && (
                    <option value="purge">Queue permanent deletion</option>
                  )}
                </select>
              </label>
              <label>
                New date for review
                <input type="date" name="review_date" />
              </label>
              <label>
                Reason for this decision
                <input
                  name="rationale"
                  minLength={5}
                  maxLength={400}
                  required
                />
              </label>
              {f.removed_at && !f.held && (
                <label>
                  For permanent deletion only, type PURGE
                  <input name="confirmation" autoComplete="off" />
                </label>
              )}
              <button>Record decision</button>
            </form>
          )}
          {history
            .filter((h) => h.document_id === f.id)
            .map((h) => (
              <p key={h.id}>
                {when(h.created_at)} · {h.action} · {h.reason}
              </p>
            ))}
        </details>
      ))}
    </section>
  );
}

export default async function GovernancePage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const ctx = await requireInternalUserContext();
  if (!ctx)
    return (
      <main className="content governance">
        <h1>Governance</h1>
        <p>Agreements and requests require an authenticated workspace.</p>
      </main>
    );
  const org = ctx.organization.id;
  const admin = ctx.role === "delaro_admin";
  const [records, { memberships }] = await Promise.all([
    governanceRecords(org),
    getClientAdministration(),
  ]);
  const latest = latestVersions(records.documents);
  const members = new Map(
    memberships.map((m) => [m.id, m.fullName || m.email]),
  );
  const clients = memberships.filter(
    (m) =>
      m.status === "active" &&
      ["client_admin", "client_user", "read_only"].includes(m.role),
  );
  return (
    <main className="content governance">
      <p className="eyebrow">
        {ctx.organization.name} · <Link href="/clients">Switch client</Link>
      </p>
      <h1>Governance</h1>
      <Notice code={(await searchParams).notice} />
      {admin ? (
        <details>
          <summary>Publish a reviewed document</summary>
          <p>
            Use final text approved for {ctx.organization.name}. Each new
            version supersedes the previous version of that type. Required
            responses immediately restrict client access. Confirm the signer’s
            authority separately before assigning a company agreement.
          </p>
          <form action={submitGovernance}>
            <Fields op="publish" org={org} admin />
            <label>
              Document
              <select name="kind">
                {Object.entries(labels).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Version
              <input name="version" required maxLength={64} />
            </label>
            <label>
              Audience
              <select name="audience" defaultValue="reference">
                <option value="reference">
                  Reference only · notices, terms, providers or AI
                </option>
                <option value="individual">
                  Each user · terms, privacy or AI
                </option>
                <option value="company">
                  Designated signer · company agreements only
                </option>
              </select>
            </label>
            <label>
              Company agreements only
              <select name="signer">
                <option value="">No signer</option>
                {clients
                  .filter((m) => m.role === "client_admin")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.email}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Approved text
              <textarea
                name="body"
                rows={12}
                minLength={80}
                maxLength={60000}
                required
              />
            </label>
            <label>
              Type APPROVED to confirm legal review and authority to publish
              <input
                autoComplete="off"
                name="review"
                pattern="APPROVED"
                required
              />
            </label>
            <button>Publish version</button>
          </form>
        </details>
      ) : (
        <p>
          Only Delaro administrators can publish documents, review private
          requests and manage file retention.
        </p>
      )}
      <section>
        <h2>Versions & receipts</h2>
        {!records.documents.length && (
          <p>No published agreements. Access is unchanged.</p>
        )}
        {records.documents.map((doc) => {
          const current = latest.get(doc.kind) === doc.id;
          const required =
            doc.audience === "company"
              ? [doc.signer_id!]
              : doc.audience === "reference"
                ? []
                : clients.map((m) => m.id);
          const pending = required.filter(
            (id) => !receiptFor(doc, records.receipts, id),
          );
          return (
            <article key={doc.id}>
              <DocumentText doc={doc} current={current}>
                {records.receipts
                  .filter((r) => r.document_id === doc.id)
                  .map((r) => (
                    <p key={r.membership_id}>
                      {members.get(r.membership_id) ?? r.membership_id} ·{" "}
                      {when(r.accepted_at)}
                    </p>
                  ))}
                {current &&
                  pending.map((m) => (
                    <p key={m}>Outstanding · {members.get(m) ?? m}</p>
                  ))}
              </DocumentText>
              {current && (
                <p>
                  {doc.audience === "reference"
                    ? "For reference"
                    : pending.length + " outstanding"}
                </p>
              )}
            </article>
          );
        })}
      </section>
      {admin && (
        <>
          <CaseHistory
            org={org}
            cases={records.cases}
            updates={records.updates}
            members={members}
          />
          <Files org={org} />
        </>
      )}
    </main>
  );
}
