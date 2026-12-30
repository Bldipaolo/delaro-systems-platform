import { workflowScope } from "@/lib/operating/workflow-scope";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { clientPeriodValue } from "@/lib/operating/workflow-value";
import { number } from "@/lib/operating/analytics";
import { asPercent, groupOf, liveCount, periodDays, periodUsage, todayUTC } from "@/lib/operating/dashboard";
import { HealthRing, Delta, WorkflowTable } from "@/components/operating/workspace";
import { PageHeader, PeriodSelector, MetricCard } from "@/components/operating/ui";
import { WorkflowPicker } from "@/components/workflows/workflow-picker";
import {
  dailyVolumePeak,
  selectedWorkflowIds,
  workflowSelectionParam,
} from "@/lib/operating/workflow-selection";
import { Volume } from "@/components/operating/charts";
import Link from "next/link";

type Query = { range?: string; status?: string; q?: string; workflows?: string | string[] };
export default async function WorkflowsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const [data, p] = await Promise.all([clientAnalytics(), searchParams]);
  const range = periodDays(p.range),
    end = todayUTC();
  if (!data.flows.length) {
    return <main className="dash">
      <PageHeader title="Workflows" description="No workflows have been added to this workspace yet." />
    </main>;
  }
  const options = ["All workflows", "Healthy", "Monitoring", "Issues"];
  const filter = options.includes(p.status ?? "") ? p.status! : options[0],
    q = typeof p.q === "string" ? p.q.trim() : "";
  const selected = selectedWorkflowIds(data.flows, p.workflows);
  const workflows = workflowSelectionParam(selected, data.flows.length);
  const selectionQuery = workflows ? { workflows } : {};
  const picked = new Set(selected);
  const searched = data.flows.filter(
    (f) =>
      picked.has(f.id) && [f.name, f.purpose, f.measure].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  const match = (status: string) => searched.filter((f) => status === options[0] || groupOf(f) === status);
  const scope = workflowScope(
    data,
    match(filter).map((f) => f.id),
  );
  const { flows } = scope;
  const stats = periodUsage(flows, range, end);
  const peak = dailyVolumePeak(flows, range, end);
  const selection = flows.map((f) => f.id).join(",");
  return (
    <main className="dash">
      <PageHeader
        title="Workflows"
        description={flows.length === 1 ? flows[0].name : flows.length === data.flows.length ? "Performance across all workflows." : flows.length + " matching workflows"}
      >
        <PeriodSelector range={range} end={end} params={{ status: filter, q, workflows }} />
      </PageHeader>
      {data.flows.length > 0 && (
        <WorkflowPicker options={data.flows.map(({ id, name }) => ({ id, name }))} selected={selected} />
      )}
      {flows.length > 0 && <div className="panel strip dash-fleet" key={selection}>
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
          <MetricCard label="Value" {...clientPeriodValue(scope, stats.start, end, range + " days")} />
        </dl>
      </div>}
      {flows.length === 1 && (
        <nav className="op-links" aria-label="Selected workflow">
          <Link href={"/workflows/" + flows[0].id + "?range=" + range}>Performance →</Link>
          <Link href={"/impact?workflow=" + flows[0].id}>Impact →</Link>
          <Link href={"/activity?workflow=" + flows[0].id}>Activity →</Link>
        </nav>
      )}
      <section className="workflow-volumes" aria-labelledby="execution-volume">
        <h2 id="execution-volume">Execution volume</h2>
        {flows.map((flow) => (
          <Volume
            compact
            flows={[flow]}
            range={range}
            end={end}
            key={flow.id + ":" + range}
            comparisonMax={peak}
          />
        ))}
        {!flows.length && (
          <p className="panel dash-empty" role="status">
            {!selected.length ? "Select a workflow to see its runs." : "No workflows match these filters."}{" "}
            <Link href={"/workflows?range=" + range}>Show all workflows →</Link>
          </p>
        )}
      </section>
      <section>
        <div className="panel-head dash-tools">
          <nav className="dash-tabs" aria-label="Workflow status">
            {options.map((s) => (
              <Link
                key={s}
                scroll={false}
                aria-current={filter === s ? "true" : undefined}
                href={{ pathname: "/workflows", query: { status: s, range, q, ...selectionQuery } }}
              >
                {s} <small>{match(s).length}</small>
              </Link>
            ))}
          </nav>
          <form role="search" className="dash-controls">
            {workflows && <input type="hidden" name="workflows" value={workflows} />}
            <input type="hidden" name="range" value={range} />
            <input type="hidden" name="status" value={filter} />
            <input
              name="q"
              key={q}
              type="search"
              aria-label="Search workflows"
              placeholder="Search workflows…"
              defaultValue={q}
            />
            <button className="outline">Filter</button>
            {q && (
              <Link href={{ pathname: "/workflows", query: { status: filter, range, ...selectionQuery } }}>
                Clear
              </Link>
            )}
          </form>
        </div>
        {flows.length > 0 && <>
          <WorkflowTable rows={flows.map((flow) => ({ flow, data: scope }))} range={range} end={end} />
          <small>
            Estimates cover the selected period. Verified totals are cumulative. Trends show the last 14 days.
          </small>
        </>}
      </section>
    </main>
  );
}
