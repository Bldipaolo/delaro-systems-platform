import { dashboardValue, estimateDisplay, valueTimeline } from "@/lib/operating/workflow-value";
import { OperationsIcon, PerformanceIcon, DecisionIcon, ReviewIcon } from "@/components/layout/icons";
import Link from "next/link";
import type { Report } from "@/lib/data/report-feed";
import { durationLabel, statusLabel } from "@/lib/workflow-observability/types";
import { Spark, MeasureSpark } from "./spark";
import {
  contribution,
  health,
  number,
  series,
  timeGroups,
  valueGroups,
  valueLabel,
  type WorkspaceAnalytics,
  type Flow,
} from "@/lib/operating/analytics";
import { asPercent, groupOf, liveCount, periodUsage, timeLabel } from "@/lib/operating/dashboard";
import { Badge, FlowIcon, MetricCard as Kpi, PageHeader, PeriodSelector, Ring, sliceColor } from "./ui";
import { Volume } from "./charts";
export { timeLabel };
export { Kpi };

export function Delta({
  value,
  prior,
  unit = "",
  days,
}: {
  value: number | null;
  prior: number | null | undefined;
  unit?: string;
  days: number;
}) {
  if (prior == null || value == null || (!unit && prior <= 0)) return <>Last {days} days</>;
  const change = unit ? value - prior : (100 * (value - prior)) / prior;
  return (
    <>
      <b data-tone={change > 0 ? "Healthy" : change < 0 ? "Issues" : ""}>
        {change > 0 ? "+" : ""}
        {number(change)}
        {unit || "%"}
      </b>{" "}
      vs prior {days}D
    </>
  );
}
export function HealthRing({ flows }: { flows: Flow[] }) {
  const names = ["Healthy", "Monitoring", "Issues"];
  const parts = names.map((name) => flows.filter((f) => groupOf(f) === name).length);
  return (
    <div className="dash-health">
      <Ring parts={parts}>{flows.length ? Math.round((parts[0] / flows.length) * 100) + "%" : "—"}</Ring>
      <div>
        <h3>Workflow health</h3>
        {names.map((v, i) => (
          <small key={v} data-tone={v}>
            {parts[i]} {v}
          </small>
        ))}
      </div>
    </div>
  );
}
type Row = { flow: Flow; data: WorkspaceAnalytics; org?: string; client?: string };
export function WorkflowTable({
  rows,
  range,
  end,
  compact = false,
}: {
  rows: Row[];
  range: number;
  end: string;
  compact?: boolean;
}) {
  const titles = [
    "Workflow",
    ...(compact ? [] : ["Purpose"]),
    "Status",
    "Executions (" + range + "D)",
    "Reliability",
    ...(compact ? [] : ["Primary metric"]),
    "Time impact",
    "Value",
    "14D trend",
    ...(!compact ? ["Issues"] : []),
  ];
  return (
    <div className={"dash-table-wrap" + (compact ? " condensed" : "")}>
      <table className="dash-table">
        <thead>
          <tr>
            {titles.map((v) => (
              <th key={v} scope="col">
                {v}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ flow: f, data, org, client }) => {
            const counts = periodUsage([f], range, end);
            const amounts = data.amounts.filter((a) => a.workflow === f.id);
            const time = timeLabel({
              ...data,
              flows: [f],
              amounts,
              time: data.time.filter((t) => t.workflow === f.id),
            });
            const estimate = f.estimate && estimateDisplay(f.estimate);
            const purpose = f.purpose || "Not documented";
            const href = org
              ? "/internal/workflows/" + f.id + "?organizationId=" + org
              : "/workflows/" + f.id + "?range=" + range;
            return (
              <tr key={f.id}>
                <th scope="row">
                  <Link href={href}>
                    <FlowIcon name={f.name} />
                    <span>
                      {f.name}
                      {client && <small>{client}</small>}
                      {compact && f.purpose && <small>{purpose}</small>}
                    </span>
                  </Link>
                </th>
                {!compact && <td data-label="Purpose">{purpose}</td>}
                <td data-label="Status">
                  <Badge state={groupOf(f)}>{health(f)}</Badge>
                </td>
                <td data-label="Executions">{number(counts.runs)}</td>
                <td data-label="Reliability">{asPercent(counts.reliability)}</td>
                {!compact && (
                  <td data-label="Primary metric">
                    {f.measure || (f.estimate?.automatic ? "Qualifying runs" : "Pending")}
                  </td>
                )}
                <td data-label="Time impact">
                  {time.value}
                  {time.value !== "Pending" && <small>{time.note}</small>}
                </td>
                <td data-label="Value">
                  {amounts.length ? (
                    <>
                      {valueLabel(amounts)}
                      <small>Verified</small>
                    </>
                  ) : estimate ? (
                    <>
                      {estimate.value}
                      <small>{estimate.note}</small>
                    </>
                  ) : org && f.hasValueDraft ? (
                    "Internal draft"
                  ) : (
                    "Pending"
                  )}
                  {org && (
                    <small>
                      <Link href={href + "#value"}>
                        {estimate ? "Edit value" : f.hasValueDraft ? "Review draft" : "Set value"} →
                      </Link>
                    </small>
                  )}
                </td>
                <td data-label="14D trend">
                  <Spark flows={[f]} end={end} />
                </td>
                {!compact && (
                  <td data-label="Issues">{f.issues || (groupOf(f) === "Issues" ? "Review" : "—")}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && <p className="table-empty">No workflows match this view.</p>}
    </div>
  );
}
export const reportDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  });
export function Recent({ reports }: { reports: Report[] }) {
  return (
    <aside className="panel dash-recent">
      <h2>Recent activity</h2>
      <small>Latest workflow reports · UTC</small>
      <ol>
        {reports.map((r) => (
          <li key={r.id} data-tone={r.status}>
            <Link href={"/workflows/" + r.workflowId + "/executions/" + r.id}>
              <svg className="report-icon" aria-hidden="true" viewBox="0 0 20 20" width="20" height="20">
                <circle cx="10" cy="10" r="10" fill="currentColor" opacity=".21" />
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d={
                    r.status === "successful"
                      ? "m5.5 10 3 3 6-6"
                      : r.status === "failed"
                        ? "M10 5v6m0 3v.2"
                        : "M6 10h8"
                  }
                />
              </svg>
              <time dateTime={r.date}>{reportDate(r.date)}</time>
              <strong>{r.name}</strong>
              <small>
                {statusLabel(r.status)}
                {r.duration != null ? " · " + durationLabel(r.duration) : ""}
              </small>
            </Link>
          </li>
        ))}
      </ol>
      {!reports.length && <p>No reports in the last 30 days.</p>}
      <Link href="/activity">View full activity →</Link>
    </aside>
  );
}
export function OverviewAnalytics({
  data,
  organization,
  reports,
  range,
  end,
}: {
  data: WorkspaceAnalytics;
  organization: string;
  reports: Report[];
  range: number;
  end: string;
}) {
  const value = dashboardValue(data);
  const { flows, amounts } = data,
    counts = periodUsage(flows, range, end),
    time = timeLabel(data),
    groups = valueGroups(amounts);
  const history =
    groups.length === 1 ? series(amounts.map((a) => ({ month: a.month, value: a.amount }))) : [];
  const hours = timeGroups(data),
    live = liveCount(flows);
  const ranked = contribution(amounts);
  const breakdown =
    ranked.length > 1 &&
    ranked.every((r) => r.share != null && r.value >= 0 && flows.some((f) => f.id === r.id));
  const latest = reports[0];
  const summary = (
    <section className="dash-summary">
      <header className="panel-head">
        <div>
          <h2>Workflows</h2>
          <p>Operational systems and their current performance.</p>
        </div>
        <Link href={"/workflows?range=" + range}>View all workflows →</Link>
      </header>
      <WorkflowTable
        compact
        range={range}
        end={end}
        rows={[...flows]
          .sort(
            (a, b) =>
              b.issues - a.issues || periodUsage([b], range, end).runs - periodUsage([a], range, end).runs,
          )
          .slice(0, 5)
          .map((flow) => ({ flow, data }))}
      />
    </section>
  );
  const volume = <Volume key={range} flows={flows} range={range} end={end} />;
  const liveCard = <Kpi label="Live workflows" value={number(live)} note={flows.length + " monitored"} />;
  const runs = (
    <Kpi
      label={"Executions (" + range + "D)"}
      value={number(counts.runs)}
      note={<Delta value={counts.runs} prior={counts.prior?.runs} days={range} />}
    >
      <Spark flows={flows} end={end} />
    </Kpi>
  );
  const timed = flows.flatMap((f) =>
    f.estimate?.kind === "minutes" && f.estimate.automatic ? [f.estimate] : [],
  );
  const clock = (
    <Kpi label="Time impact" value={time.value} note={time.note}>
      {!hours.length && timed.length === 1 && (
        <MeasureSpark
          label="Recorded qualifying volume"
          values={valueTimeline(timed[0]).map((p) => p.units)}
        />
      )}
      {hours.length === 1 && (
        <MeasureSpark values={series(hours[0][1]).map((p) => p.value)} label="Monthly hours" />
      )}
    </Kpi>
  );
  const cumulative = (
    <MeasureSpark values={history.map((p) => p.cumulative)} label="Cumulative realized value" />
  );
  return (
    <main className="dash dash-overview-page">
      <PageHeader
        title={amounts.length ? organization : "Overview"}
        description={
          amounts.length
            ? "Operational performance and measured impact across Delaro workflows."
            : "Live operational performance, impact, and value across " + organization + "."
        }
      >
        <PeriodSelector range={range} end={end} />
      </PageHeader>
      {amounts.length ? (
        <>
          <dl className="cards dash-verified">
            {liveCard}
            {runs}
            {clock}
            <Kpi label="Value this month" value={valueLabel(amounts.filter((a) => a.month === data.month))} />
          </dl>
          <div className="dash-real">
            {volume}
            <aside className="panel cumulative">
              <h2>Cumulative impact</h2>
              <strong>{valueLabel(amounts)}</strong>
              <Link href="/impact">Value to date →</Link>
              {cumulative}
              <strong>{time.value}</strong>
              <small>{time.note}</small>
            </aside>
            {summary}
            <aside className="panel">
              <h2>Workflow contribution</h2>
              {breakdown ? (
                <div className="dash-composition">
                  <Ring composition parts={ranked.map((r) => r.value)}>
                    100%
                  </Ring>
                  <div>
                    {ranked.map((r, i) => (
                      <p key={r.id}>
                        <i style={{ background: sliceColor(i) }} />
                        {flows.find((f) => f.id === r.id)?.name} · {number(r.share! * 100)}%
                      </p>
                    ))}
                  </div>
                </div>
              ) : (
                <Link href="/impact">View verified contributions by category →</Link>
              )}
            </aside>
          </div>
          <Recent reports={reports} />
        </>
      ) : (
        <>
          <dl className="cards dash-overview">
            <div className="dash-metric value-pending">
              <dt>
                <Link href="/impact">Value</Link>
              </dt>
              <dd data-long={value.value.length > 11} data-pending={value.value === "Pending"}>
                {value.value}
              </dd>
              <small>{value.note}</small>
              <svg viewBox="0 0 300 130" aria-hidden="true" fill="none">
                {Array.from({ length: 24 }, (_, i) => (
                  <path
                    key={i}
                    d={"M0 " + (131 + i) + " C175 130 233 " + (122 - i * 5) + " 310 " + (85 - i * 3)}
                    stroke="currentColor"
                    strokeWidth=".75"
                    strokeDasharray={i < 12 ? "1 3" : undefined}
                    opacity={0.08 + i * 0.009}
                  />
                ))}
              </svg>
            </div>
            {clock}
            {liveCard}
            {runs}
            <Kpi
              label="Reliability"
              value={asPercent(counts.reliability)}
              note={
                <Delta days={range} prior={counts.prior?.reliability} value={counts.reliability} unit=" pp" />
              }
            >
              <MeasureSpark
                label="Daily reliability on completed days"
                values={
                  flows.length === 1
                    ? [...flows[0].days]
                        .sort((a, b) => (a.day ?? "").localeCompare(b.day ?? ""))
                        .filter((d) => d.day && d.day >= counts.start && d.day <= end && d.ok + d.failed)
                        .map((d) => (100 * d.ok) / (d.ok + d.failed))
                    : []
                }
              />
            </Kpi>
          </dl>
          <div className="dash-current">
            {volume}
            <aside className="panel dash-now">
              <h2>Right now</h2>
              <ul>
                <li>
                  <OperationsIcon size={17} />
                  {live} live {live === 1 ? "workflow" : "workflows"}
                </li>
                <li>
                  <PerformanceIcon size={17} />
                  {counts.ok} successful in {range} days
                </li>
                <li>
                  <DecisionIcon size={17} />
                  {data.issues || "No"} active {data.issues === 1 ? "issue" : "issues"}
                </li>
                <li>
                  <ReviewIcon size={17} />
                  {latest ? "Last run " + reportDate(latest.date) + " UTC" : "No recent runs"}
                </li>
              </ul>
              <Link className="outline" href="/activity">
                View all activity →
              </Link>
            </aside>
            {summary}
            <Recent reports={reports} />
          </div>
        </>
      )}
      <nav className="op-links" aria-label="Client resources">
        {[
          ["Decisions", "/decisions"],
          ["Files", "/documents"],
          ["Improvements", "/improvements"],
          ["Operations", "/operations"],
        ].map(([label, href]) => (
          <Link href={href} key={href}>
            {label} →
          </Link>
        ))}
      </nav>
    </main>
  );
}
