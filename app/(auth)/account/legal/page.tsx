import Link from "next/link";
import { redirect } from "next/navigation";
import { getLegalContext } from "@/lib/auth/context";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { signOutAction } from "@/app/(auth)/actions";
import { governanceRecords } from "@/lib/governance/data";
import {
  latestVersions,
  receiptFor,
  canRespond,
  requests,
} from "@/lib/governance/policies";
import {
  Fields,
  Notice,
  DocumentText,
  CaseHistory,
  when,
} from "@/components/governance/records";
import { submitGovernance, selectLegalWorkspace } from "./actions";

export const metadata = { title: "Legal center | Delaro Systems" };

export default async function LegalCenter({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const ctx = await getLegalContext();
  if (!ctx) redirect("/access-pending");
  const org = ctx.organization.id;
  const records = await governanceRecords(org);
  const latest = latestVersions(records.documents);
  return (
    <main className="governance gov-solo">
      <nav>
        {records.ready && <Link href="/overview">← Workspace</Link>}
        {records.ready && <Link href="/onboarding">Client onboarding</Link>}
        <Link href="/account">Account</Link>
        <form action={signOutAction}>
          <button>Sign out</button>
        </form>
      </nav>
      <p className="eyebrow">{ctx.organization.name}</p>
      <h1>Legal center</h1>
      <p>Review agreements for this workspace, make a privacy request or check a response.</p>
      <div className="legal-links">
        <Link href="/legal">Privacy notice</Link>
        <a href="#agreements">Agreements</a>
        <a href="#requests">Privacy requests</a>
        <a href="#history">Request history</a>
      </div>
      {ctx.organizations.length > 1 && (
        <form action={selectLegalWorkspace}>
          <label>
            Workspace
            <select name="workspace" defaultValue={org}>
              {ctx.organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <button>Switch workspace</button>
        </form>
      )}
      <Notice code={(await searchParams).notice} />
      {!records.ready && (
        <p className="gov-status">
          Review any outstanding items below. Your organization may also need
          its designated administrator to accept a company agreement before you
          can continue.
        </p>
      )}
      <section id="agreements">
        <h2>Workspace agreements</h2>
        {!records.documents.length && (
          <p>No documents have been published for your account.</p>
        )}
        {records.documents.map((doc) => {
          const current = latest.get(doc.kind) === doc.id;
          const receipt = receiptFor(doc, records.receipts, ctx.membership.id);
          const privacy = doc.kind === "privacy";
          return (
            <article key={doc.id}>
              <DocumentText doc={doc} current={current}>
                {current &&
                  !receipt &&
                  canRespond(doc, ctx.membership.id, ctx.role) && (
                    <form action={submitGovernance}>
                      <Fields org={org} op="accept" />
                      <input type="hidden" name="document" value={doc.id} />
                      {doc.audience === "company" && (
                        <label className="gov-check">
                          <input
                            name="authority"
                            type="checkbox"
                            value="yes"
                            required
                          />
                          I have authority to enter this agreement on behalf of{" "}
                          {ctx.organization.name}.
                        </label>
                      )}
                      <label className="gov-check">
                        <input
                          name="confirm"
                          type="checkbox"
                          value="yes"
                          required
                        />
                        {privacy
                          ? "I acknowledge receipt of this notice."
                          : "I have read and agree to this version."}
                      </label>
                      <button>
                        {privacy ? "Acknowledge notice" : "Accept agreement"}
                      </button>
                    </form>
                  )}
              </DocumentText>
              {receipt ? (
                <p>
                  {privacy
                    ? "Acknowledged"
                    : doc.audience === "company"
                      ? "Accepted for the organization"
                      : "Accepted"}{" "}
                  · {when(receipt.accepted_at)}
                </p>
              ) : (
                current && (
                  <p>
                    {doc.audience === "reference" ||
                    canViewInternalWorkspace(ctx.role)
                      ? "For reference"
                      : canRespond(doc, ctx.membership.id, ctx.role)
                        ? "Your review required"
                        : "Awaiting designated administrator"}
                  </p>
                )
              )}
            </article>
          );
        })}
      </section>
      <section id="requests">
        <h2>Privacy & security requests</h2>
        <p>
          Describe the issue briefly. Leave out passwords, customer records and
          other sensitive details. A Delaro administrator reviews each request.
          For urgent incidents, use your engagement’s emergency contact too.
        </p>
        <form action={submitGovernance}>
          <Fields org={org} op="request" />
          <label>
            Request
            <select name="category">
              {Object.entries(requests)
                .filter(
                  ([key]) =>
                    key !== "offboarding" ||
                    ["delaro_admin", "client_admin"].includes(ctx.role),
                )
                .map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Details
            <textarea name="message" minLength={3} maxLength={1800} required />
          </label>
          <button>Send request</button>
        </form>
      </section>
      <div id="history"><CaseHistory org={org} cases={records.cases} updates={records.updates} /></div>
    </main>
  );
}
