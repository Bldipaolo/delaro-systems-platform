import { workflowScope } from "@/lib/operating/workflow-scope";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { clientPeriodValue } from "@/lib/operating/workflow-value";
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
  const options = ["All workflows", "Healthy", "Monitoring", "Issues"];
  const filter = options.includes(p.status ?? "") ? p.status! : options[0],
    q = typeof p.q === "string" ? p.q.trim() : "";
  const searched = data.flows.filter((f) =>
    [f.name, f.purpose, f.measure].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const match = (status: string) => searched.filter(f => status === options[0] || groupOf(f) === status);
  const scope = workflowScope(data, match(filter).map(f => f.id));
  const { flows } = scope;
  const stats = periodUsage(flows, range, end);
  const time = timeLabel(scope);
  const selection = flows.map(f => f.id).join(",");
  return (
    <main className="dash">
      <PageHeader title="Workflows" description={flows.length === 1 ? flows[0].name : flows.length + " matching workflows"}>
        <PeriodSelector range={range} end={end} params={{ status: filter, q }} />
      </PageHeader>
      <div className="panel strip dash-fleet" key={selection}>
        <HealthRing flows={flows} />
        <dl>
          <MetricCard label="Live workflows" value={number(liveCount(flows))} />
          <MetricCard
            label="Executions"
            value={number(stats.runs)}
            note={<Delta value={stats.runs} prior={stats.prior?.runs} days={range} />}
          />
          <MetricCard
            label="Success rate"
            value={asPercent(stats.reliability)}
            note={
              <Delta value={stats.reliability} prior={stats.prior?.reliability} days={range} unit=" pp" />
            }
          />
          <MetricCard label="Time impact" value={time.value} note={time.note} />
          <MetricCard label="Value" {...clientPeriodValue(scope, stats.start, end, range + " days")} />
        </dl>
      </div>
      {flows.length === 1 && <nav className="op-links" aria-label="Selected workflow">
        <Link href={"/workflows/" + flows[0].id + "?range=" + range}>Performance →</Link>
        <Link href={"/impact?workflow=" + flows[0].id}>Impact →</Link>
        <Link href={"/activity?workflow=" + flows[0].id}>Activity →</Link>
      </nav>}
      <Volume compact flows={flows} range={range} end={end} key={selection + range} />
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
              name="q" key={q}
              type="search"
              aria-label="Search workflows"
              placeholder="Search workflows…"
              defaultValue={q}
            />
            <button className="outline">Filter</button>
            {q && <Link href={"?range=" + range}>Clear</Link>}
          </form>
        </div>
        <WorkflowTable rows={flows.map((flow) => ({ flow, data: scope }))} range={range} end={end} />
        <small>
          Estimates cover the selected period. Verified totals are cumulative. Trends show the last 14 days.
        </small>
      </section>
    </main>
  );
}
