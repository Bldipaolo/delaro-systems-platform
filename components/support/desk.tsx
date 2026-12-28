import "./support.css";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { supportDesk, type Query } from "@/lib/support/data";
import { labels, statusLabel, pageNumber, pageSize } from "@/lib/support/model";
import { Composer } from "./controls";

export function Stamp({ value }: { value: string }) {
  return (
    <time dateTime={value}>
      {new Date(value).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      })}{" "}
      UTC
    </time>
  );
}
export function Pages({
  path,
  page,
  more,
  thread = false,
}: {
  path: string;
  page: number;
  more: boolean;
  thread?: boolean;
}) {
  const href = (p: number) =>
    path + (path.includes("?") ? "&" : "?") + "page=" + p;
  return page > 1 || more ? (
    <nav className="support-nav" aria-label="Pages">
      {page > 1 && (
        <Link href={href(page - 1)}>← Newer{thread ? " messages" : ""}</Link>
      )}
      {more && (
        <Link href={href(page + 1)}>Older{thread ? " messages" : ""} →</Link>
      )}
    </nav>
  ) : null;
}
export async function Desk({
  internal = false,
  params,
}: {
  internal?: boolean;
  params: Query;
}) {
  const data = await supportDesk(internal, params);
  if (!data)
    return <p>Support requests are available in signed-in workspaces.</p>;
  const path = internal ? "/internal/support" : "/help";
  const page = pageNumber(params.page);
  if (data.view === "thread") {
    const { row, workflow, requester, messages, organization } = data;
    const thread = path + "?thread=" + row.id;
    return (
      <section className="support-area support-thread">
        <Link href={path}>← {internal ? "Support inbox" : "My requests"}</Link>
        <div className="support-card">
          <div className="support-head">
            <div>
              <p>
                {[
                  internal && organization,
                  internal && requester,
                  labels[row.category],
                  workflow,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h2>{row.subject}</h2>
            </div>
            <strong>{statusLabel(row.status, internal)}</strong>
          </div>
          <Pages
            path={thread}
            page={page}
            more={page * pageSize < row.revision}
            thread
          />
          {messages.map((m) => {
            const team = m.action === "reply" || m.action === "resolve";
            return (
              <div
                key={m.revision}
                id={m.revision === row.revision ? "latest" : undefined}
                className="support-message"
              >
                <div className="support-head">
                  <b>
                    {team
                      ? "Delaro"
                      : internal
                        ? requester || "Requester"
                        : "You"}
                    {m.action === "resolve" ? " · Resolved" : ""}
                  </b>
                  <Stamp value={m.created_at} />
                </div>
                <p>{m.body}</p>
              </div>
            );
          })}
          {page > 1 ? (
            <Link href={thread}>Go to latest reply →</Link>
          ) : internal && row.status === "resolved" ? (
            <p>
              This request is resolved. The requester can reopen it by replying.
            </p>
          ) : (
            data.canWrite && (
              <Composer
                key={row.id + row.revision}
                membership={data.membership}
                ticket={row}
                internal={internal}
              />
            )
          )}
        </div>
      </section>
    );
  }
  const filter = internal && params.filter === "open";
  const selected = data.options.find((w) => w.id === params.workflow)?.id;
  return (
    <section
      className={
        "support-area" + (internal || !data.canWrite ? "" : " support-columns")
      }
    >
      {!internal && data.canWrite && (
        <div className="support-card">
          <h2>Contact Delaro</h2>
          <Composer
            key={data.membership + (selected || "new")}
            membership={data.membership}
            nonce={randomUUID()}
            options={data.options}
            selected={selected}
            internal={false}
          />
        </div>
      )}
      <div className="support-card">
        {internal ? (
          <nav className="support-nav" aria-label="Support filters">
            <Link href={path} aria-current={!filter ? "page" : undefined}>
              All requests
            </Link>
            <Link
              href={path + "?filter=open"}
              aria-current={filter ? "page" : undefined}
            >
              Needs reply
            </Link>
          </nav>
        ) : (
          <h2>My requests</h2>
        )}
        {!data.canWrite && (
          <p>
            Your access is read only. Ask your administrator to open a request.
          </p>
        )}
        {!data.rows.length && (
          <p>
            {filter
              ? "No requests need a reply."
              : internal
                ? "No requests yet."
                : "Your requests and replies will appear here."}
          </p>
        )}
        {data.rows.map((r) => (
          <Link
            className="support-row"
            key={r.id}
            href={path + "?thread=" + r.id}
          >
            <div>
              <small>
                {internal ? r.organization + " · " : ""}
                {labels[r.category]}
              </small>
              <h3>{r.subject}</h3>
              <Stamp value={r.updated_at} />
            </div>
            <strong>{statusLabel(r.status, internal)} →</strong>
          </Link>
        ))}
        <Pages
          path={path + (filter ? "?filter=open" : "")}
          page={page}
          more={data.hasMore}
        />
        {!internal && <Link href="/notifications">View notifications →</Link>}
      </div>
    </section>
  );
}
