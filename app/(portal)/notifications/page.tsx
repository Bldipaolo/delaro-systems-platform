import Link from "next/link";
import { Stamp, Pages } from "@/components/support/desk";
import { NoticeButton } from "@/components/support/controls";
import { notifications, type Query } from "@/lib/support/data";
import {
  destination,
  noticeLabel,
  pageSize,
  pageNumber,
} from "@/lib/support/model";
export default async function Notifications({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const params = await searchParams;
  const page = pageNumber(params.page);
  const unread = params.filter === "unread";
  const data = await notifications(page, unread);
  const rows = data.slice(0, pageSize);
  const fresh = rows.filter((n) => !n.read_at);
  return (
    <main className="dash support-page">
      <header className="dash-head">
        <div>
          <h1>Notifications</h1>
          <p>Latest updates on your requests and shared issues.</p>
        </div>
      </header>
      <section className="support-area support-card">
        <div className="support-head">
          <nav className="support-nav" aria-label="Notification filters">
            <Link
              href="/notifications"
              aria-current={!unread ? "page" : undefined}
            >
              All updates
            </Link>
            <Link
              href="/notifications?filter=unread"
              aria-current={unread ? "page" : undefined}
            >
              Unread
            </Link>
          </nav>
          {!!fresh.length && (
            <NoticeButton items={fresh} label="Mark page as read" />
          )}
        </div>
        {!rows.length && (
          <p>
            {page > 1
              ? "No more updates on this page."
              : unread
                ? "You’re all caught up."
                : "No updates yet. Replies and shared issues will appear here."}
          </p>
        )}
        {rows.map((n) => (
          <div className="support-row" key={n.kind + n.item_id + n.version}>
            <div>
              <small>
                {!n.read_at && <strong>New · </strong>}
                {noticeLabel(n.kind, n.status)}
              </small>
              <h2>{n.title}</h2>
              <Stamp value={n.occurred_at} />
            </div>
            {n.read_at ? (
              <Link href={destination(n)}>View →</Link>
            ) : (
              <NoticeButton
                items={[n]}
                label={n.kind === "support" ? "Read reply →" : "View issue →"}
                open
              />
            )}
          </div>
        ))}
        <Pages
          path={unread ? "/notifications?filter=unread" : "/notifications"}
          page={page}
          more={data.length > pageSize}
        />
      </section>
      <Link className="help-link" href="/help">
        Get help →
      </Link>
    </main>
  );
}
