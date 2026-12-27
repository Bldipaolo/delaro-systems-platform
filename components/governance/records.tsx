import { submitGovernance } from "@/app/(auth)/account/legal/actions";
import {
  labels,
  requests,
  states,
  type Agreement,
  type Ticket,
  type Update,
} from "@/lib/governance/policies";

export function when(value: string) {
  return (
    new Date(value).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }) + " UTC"
  );
}

export function Notice({ code }: { code?: string }) {
  const messages = new Map(
    Object.entries({
      invalid:
        "Check all fields, including confirmations, and try again in the selected workspace.",
      denied:
        "Nothing changed. Refresh the page and check the selected version, permissions and required fields.",
      request: "Request received. Return here for updates.",
      accept: "Response recorded. You can keep a copy by printing this page.",
      respond: "Response recorded.",
      publish: "Version published.",
      file: "File decision recorded.",
      close_access:
        "Client access closed. Complete the external offboarding checklist.",
    }),
  );
  return code && messages.has(code) ? (
    <p role="status" className="gov-status">
      {messages.get(code)}
    </p>
  ) : null;
}

export function Fields({
  org,
  op,
  admin = false,
}: {
  org: string;
  op: string;
  admin?: boolean;
}) {
  return (
    <>
      <input type="hidden" name="workspace" value={org} />
      <input type="hidden" name="op" value={op} />
      {admin && <input type="hidden" name="from" value="admin" />}
    </>
  );
}
export function DocumentText({
  doc,
  current,
  children,
}: {
  doc: Agreement;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <details>
      <summary>
        {labels[doc.kind]} · {doc.version}{" "}
        <small>
          {current ? "Current" : "Previous"} · {when(doc.published_at)}
        </small>
      </summary>
      <div className="gov-text">{doc.body}</div>
      {children}
    </details>
  );
}

export function CaseHistory({
  org,
  cases,
  updates,
  members,
}: {
  org: string;
  cases: Ticket[];
  updates: Update[];
  members?: Map<string, string>;
}) {
  return (
    <section>
      <h2>Request history</h2>
      {!cases.length && <p>No requests yet.</p>}
      {cases.map((ticket) => {
        const entries = updates.filter((u) => u.case_id === ticket.id);
        const open = !entries.some((u) =>
          ["access_closed", "declined", "resolved"].includes(u.state),
        );
        return (
          <details key={ticket.id}>
            <summary>
              {requests[ticket.category]} ·{" "}
              {entries.length ? states[entries[0].state] : "Received"}
              <small>
                {members &&
                  (members.get(ticket.membership_id) ?? "Former member") +
                    " · "}
                {when(ticket.created_at)}
              </small>
            </summary>
            <p className="gov-text">{ticket.message}</p>
            {entries.map((u) => (
              <p key={u.id} className="gov-text">
                <strong>
                  {states[u.state]} · {when(u.created_at)}
                </strong>
                <br />
                {u.response}
              </p>
            ))}
            {members && open && (
              <>
                <form action={submitGovernance}>
                  <Fields op="respond" org={org} admin />
                  <input type="hidden" name="ticket" value={ticket.id} />
                  <label>
                    Update status
                    <select name="state">
                      {(
                        ["review", "waiting", "resolved", "declined"] as const
                      ).map((s) => (
                        <option key={s} value={s}>
                          {states[s]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Reply visible to the requester
                    <textarea
                      name="response"
                      required
                      minLength={3}
                      maxLength={1800}
                    />
                  </label>
                  <button>Save reply</button>
                </form>
                {ticket.category === "offboarding" && (
                  <details>
                    <summary>Close client access</summary>
                    <p>
                      Verify authority and deliver any agreed export first. This
                      suspends all client memberships for this workspace,
                      disables measurement sources and revokes active reporting
                      credentials. It preserves records. Complete vendor
                      shutdown separately.
                    </p>
                    <form action={submitGovernance}>
                      <Fields op="close_access" org={org} admin />
                      <input type="hidden" name="ticket" value={ticket.id} />
                      <label>
                        Closure record
                        <textarea
                          name="response"
                          required
                          minLength={3}
                          maxLength={1800}
                        />
                      </label>
                      <label>
                        Type CLOSE ACCESS to confirm
                        <input
                          name="confirmation"
                          pattern="CLOSE ACCESS"
                          autoComplete="off"
                          required
                        />
                      </label>
                      <button>Close workspace access</button>
                    </form>
                  </details>
                )}
              </>
            )}
          </details>
        );
      })}
    </section>
  );
}
