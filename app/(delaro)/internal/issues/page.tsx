import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { createClient } from "@/lib/supabase/server";
import { Destination } from "@/components/operating/internal";
import { PageHeader, MetricCard, Badge } from "@/components/operating/ui";
import Link from "next/link";
const levels = ["Critical", "High", "Normal", "Unclassified"];
export default async function Issues({
  searchParams,
}: {
  searchParams: Promise<{ client?: string; priority?: string }>;
}) {
  const [clients, db, p] = await Promise.all([portfolioAnalytics(), createClient(), searchParams]);
  const selected = clients.filter((c) => !p.client || p.client === c.id);
  const groups = await Promise.all(
    selected.map(async (c) => {
      const issues = c.records.filter(
        (r) =>
          r.section === "action" && ["incident", "source", "signal", "workflow_failure"].includes(r.kind),
      );
      const [exceptions, timeline] = await Promise.all([
        db
          ?.from("exceptions")
          .select("id,title,status,created_at")
          .eq("organization_id", c.id)
          .in("status", ["open", "investigating", "awaiting_client"])
          .order("created_at", { ascending: false })
          .limit(30)
          .throwOnError(),
        db
          ?.from("incidents")
          .select("id,title,status,detected_at")
          .eq("organization_id", c.id)
          .order("detected_at", { ascending: false })
          .limit(5)
          .throwOnError(),
      ]);
      return {
        c,
        timeline: timeline?.data ?? [],
        records: [
          ...issues.map((r) => ({
            id: r.kind + r.record_id,
            subject: r.subject,
            detail: r.reason,
            action: r.title,
            href: r.href,
            date: r.changed_at,
            priority: r.severity === "critical" ? "Critical" : r.severity === "high" ? "High" : "Normal",
          })),
          ...(exceptions?.data ?? []).map((e) => ({
            id: e.id,
            subject: e.title,
            detail: e.status.replaceAll("_", " "),
            action: "Review exception",
            href: "/internal/exceptions",
            date: e.created_at,
            priority: "Unclassified",
          })),
        ],
      };
    }),
  );
  const rows = groups.flatMap((g) => g.records.map((r) => ({ ...r, c: g.c })));
  const visible = rows.filter((r) => !p.priority || r.priority === p.priority);
  const timeline = groups
    .flatMap((g) => g.timeline.map((t) => ({ ...t, client: g.c.name })))
    .sort((a, b) => b.detected_at.localeCompare(a.detected_at))
    .slice(0, 5);
  return (
    <main className="dash">
      <PageHeader title="Issues" description="Operational exceptions, source health, and incident response.">
        <Link href="/internal/incidents">Incident management →</Link>
      </PageHeader>
      {clients.length > 0 && <WorkflowRealtime enabled />}
      <dl className="strip panel">
        {levels.slice(0, 2).map((v) => (
          <MetricCard
            key={v}
            label={v + " priority"}
            value={String(rows.filter((r) => r.priority === v).length)}
          />
        ))}
        <MetricCard
          label="Sources needing attention"
          value={String(rows.filter((r) => r.id.startsWith("source")).length)}
        />
        <MetricCard
          label="Workflows impacted"
          value={String(
            selected.flatMap((c) => c.analytics.flows).filter((f) => f.issues || f.state === "degraded")
              .length,
          )}
        />
      </dl>
      <form className="dash-controls">
        <label>
          Client
          <select name="client" defaultValue={p.client}>
            <option value="">All clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select name="priority" defaultValue={p.priority}>
            <option value="">All priorities</option>
            {levels.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button className="outline">Apply</button>
      </form>
      <div className="dash-analysis">
        <section className="panel">
          <h2>Open issues</h2>
          {levels.map((level) => {
            const matches = visible.filter((r) => r.priority === level);
            return matches.length ? (
              <section className="record-list" key={level}>
                <Badge state={level === "Critical" ? "Issues" : level === "High" ? "Monitoring" : "neutral"}>
                  {level}
                </Badge>
                {matches.map((r) => (
                  <article key={r.c.id + r.id}>
                    <div>
                      <strong>
                        {r.c.name} · {r.subject}
                      </strong>
                      <p>{r.detail}</p>
                    </div>
                    <Destination c={r.c} href={r.href}>
                      {r.action} →
                    </Destination>
                  </article>
                ))}
              </section>
            ) : null;
          })}
          {!visible.length && <p className="table-empty">No open issues match these filters.</p>}
        </section>
        <section className="panel">
          <h2>Incident timeline</h2>
          <div className="record-list">
            {timeline.map((t) => (
              <Link key={t.id} href={"/internal/incidents/" + t.id}>
                <span>
                  {t.title}
                  <small>
                    {t.client} · {t.status}
                  </small>
                </span>
                <time>{t.detected_at.slice(0, 10)}</time>
              </Link>
            ))}
            {!timeline.length && <p>No recorded incidents.</p>}
          </div>
        </section>
      </div>
    </main>
  );
}
