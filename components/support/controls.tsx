"use client";
import { useActionState, useState } from "react";
import { sendRequest, readNotices } from "@/lib/support/actions";
import { categories, type Receipt } from "@/lib/support/model";
import type { Ticket } from "@/lib/support/data";

type Props = {
  membership: string;
  ticket?: Ticket;
  options?: { id: string; name: string }[];
  selected?: string;
  nonce?: string;
  internal: boolean;
};
export function Composer({
  membership,
  ticket,
  options = [],
  selected,
  nonce,
  internal,
}: Props) {
  const [error, submit, pending] = useActionState(sendRequest, "");
  const [key] = useState(nonce);
  const [category, setCategory] = useState("problem");
  const [workflow, setWorkflow] = useState(selected || "");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [resolve, setResolve] = useState(false);
  const reopening = ticket?.status === "resolved";
  const operation = !ticket
    ? "create"
    : internal
      ? resolve
        ? "resolve"
        : "reply"
      : "followup";
  return (
    <form aria-busy={pending} className="support-compose" action={submit}>
      <input type="hidden" name="membership" value={membership} />
      <input type="hidden" name="operation" value={operation} />
      {ticket ? (
        <>
          <input type="hidden" name="ticket" value={ticket.id} />
          <input type="hidden" name="revision" value={ticket.revision} />
        </>
      ) : (
        <>
          <input type="hidden" name="nonce" value={key} />
          <div className="support-fields">
            <label>
              How can we help?
              <select
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {Object.entries(categories).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {options.length > 0 ? (
              <label>
                Workflow (optional)
                <select
                  name="workflow"
                  value={workflow}
                  onChange={(e) => setWorkflow(e.target.value)}
                >
                  <option value="">General request</option>
                  {options.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <input type="hidden" name="workflow" value="" />
            )}
          </div>
          <label>
            Subject
            <input
              name="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              maxLength={120}
              required
            />
          </label>
        </>
      )}
      <label>
        {!ticket
          ? "Details"
          : internal
            ? "Reply to the client"
            : reopening
              ? "What still needs attention?"
              : "Your message"}
        <textarea
          required
          name="message"
          rows={4}
          maxLength={3000}
          aria-describedby="support-privacy"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <p id="support-privacy">
        {internal
          ? "The requester will see this reply. Keep internal notes out of the conversation."
          : "Only you and your Delaro team see this conversation. Leave out passwords and sensitive records."}
      </p>
      {internal && (
        <label className="support-check">
          <input
            type="checkbox"
            checked={resolve}
            onChange={(e) => setResolve(e.target.checked)}
          />
          Mark resolved with this reply
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="support-primary" disabled={pending}>
        {pending
          ? "Sending…"
          : !ticket
            ? "Send request"
            : resolve
              ? "Reply and resolve"
              : reopening
                ? "Reopen request"
                : "Send reply"}
      </button>
    </form>
  );
}

export function NoticeButton({
  items,
  open = false,
  label,
}: {
  items: Receipt[];
  open?: boolean;
  label: string;
}) {
  const [error, submit, pending] = useActionState(
    async (state: string, form: FormData) => {
      const result = await readNotices(state, form);
      window.dispatchEvent(new Event("delaro-notices"));
      return result;
    },
    "",
  );
  return (
    <form action={submit}>
      {items.map(({ kind, item_id, version }) => (
        <input
          type="hidden"
          key={kind + item_id}
          name="notice"
          value={JSON.stringify({ kind, item_id, version })}
        />
      ))}
      {open && <input type="hidden" name="open" value="yes" />}
      <button type="submit" className="support-text" disabled={pending}>
        {pending ? (open ? "Opening…" : "Saving…") : label}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
