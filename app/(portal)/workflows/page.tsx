import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { dashboardValue } from "@/lib/operating/workflow-value";
import { number } from "@/lib/operating/analytics";
import {
  asPercent,
  groupOf,
  liveCount,
  periodDays,
  periodUsage,
  timeLabel,
  todayUTC,
} from "@/lib/operating/dashboard";
import { HealthRing, Delta, WorkflowTable } from "@/components/operating/workspace";
import { PageHeader, PeriodSelector, MetricCard } from "@/components/operating/ui";
import { Volume } from "@/components/operating/charts";
import Link from "next/link";

type Query = { range?: string; status?: string; q?: string };
export default async function WorkflowsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const [data, p] = await Promise.all([clientAnalytics(), searchParams]);
  const range = periodDays(p.range),
    end = todayUTC();
  const { flows } = data,
    stats = periodUsage(flows, range, end),
    time = timeLabel(data);
  const options = ["All workflows", "Healthy", "Monitoring", "Issues"];
  const filter = options.includes(p.status ?? "") ? p.status! : options[0],
    q = typeof p.q === "string" ? p.q.trim() : "";
  const match = (status: string) => flows.filter((f) => status === options[0] || groupOf(f) === status);
  const filtered = match(filter).filter((f) =>
    [f.name, f.purpose, f.measure].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <main className="dash">
      <PageHeader title="Workflows" description="Live workflow performance, operational impact, and value.">
        <PeriodSelector range={range} end={end} params={{ status: filter, q }} />
      </PageHeader>
      <div className="panel strip dash-fleet">
        <HealthRing flows={flows} />
        <dl>
          <MetricCard label="Live workflows" value={number(liveCount(flows))} />
          <MetricCard
            label="Executions"
            value={number(stats.runs)}
            note={<Delta value={stats.runs} prior={stats.prior?.runs} days={range} />}
          />
          <MetricCard
            label="Reliability"
            value={asPercent(stats.reliability)}
            note={
              <Delta value={stats.reliability} prior={stats.prior?.reliability} days={range} unit=" pp" />
            }
          />
          <MetricCard label="Time impact" value={time.value} note={time.note} />
          <MetricCard label="Value" {...dashboardValue(data)} />
        </dl>
      </div>
      <Volume compact flows={flows} range={range} end={end} key={range} />
      <section>
        <div className="panel-head dash-tools">
          <nav className="dash-tabs" aria-label="Workflow status">
            {options.map((s) => (
              <Link
                key={s}
                scroll={false}
                aria-current={filter === s ? "true" : undefined}
                href={{ pathname: "/workflows", query: { status: s, range, q } }}
              >
                {s} <small>{match(s).length}</small>
              </Link>
            ))}
          </nav>
          <form role="search" className="dash-controls">
            <input type="hidden" name="range" value={range} />
            <input type="hidden" name="status" value={filter} />
            <input
              name="q"
              type="search"
              aria-label="Search workflows"
              placeholder="Search workflows…"
              defaultValue={q}
            />
            <button className="outline">Filter</button>
            {q && <Link href={"?range=" + range}>Clear</Link>}
          </form>
        </div>
        <WorkflowTable rows={filtered.map((flow) => ({ flow, data }))} range={range} end={end} />
        <small>
          Time and value totals are cumulative. Estimates are shown separately from verified results. Trends
          show the last 14 days.
        </small>
      </section>
    </main>
  );
}
