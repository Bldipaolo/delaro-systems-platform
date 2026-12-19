"use client";
import Link from "next/link";
import { asPercent, periodUsage } from "@/lib/operating/dashboard";
import { Reading } from "./reading";
import { Plot } from "./plot";
import { useState } from "react";
import { executionWindow, number, money, series, type Period, type Flow } from "@/lib/operating/analytics";

const date = (s: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(s));
type PeriodDetail = { month: string | null; name: string; value: number; href?: string };
function previousMonth(month: string) {
  const d = new Date(month);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
}
export function Trend({
  records,
  title,
  currency,
  detail,
  priorWindow = [],
}: {
  priorWindow?: { month: string; value: number; cumulative: number }[];
  records: Period[];
  title: string;
  currency?: string;
  detail?: PeriodDetail[];
}) {
  const [cumulative, setCumulative] = useState(Boolean(currency));
  const [chosen, setChosen] = useState<string | null>(null);
  const data = series(records);
  const openMonth = new Date().toISOString().slice(0, 7) + "-01";
  const format = (n: number) => (currency ? money(n, currency) : number(n) + " h");
  const points = data.map((p, i) => {
    const prior = data[i - 1];
    const adjacent = prior && prior.month === previousMonth(p.month);
    const details = [
      (p.month === openMonth ? "Month to date" : "Period") + " · " + format(p.value),
      "Cumulative · " + format(p.cumulative),
    ];
    if (adjacent) {
      details.push("Prior month · " + format(prior.value));
      if (prior.value > 0)
        details.push("Change · " + number((100 * (p.value - prior.value)) / prior.value) + "%");
    }
    const comparison = priorWindow[i];
    const previous = cumulative ? comparison?.cumulative : comparison?.value;
    if (comparison) details.push(date(comparison.month) + " · " + format(previous!));
    return { date: p.month, prior: previous, value: cumulative ? p.cumulative : p.value, details };
  });
  const latest = points.at(-1);
  return (
    <section className="op-trend">
      <header>
        <h3>{title}</h3>
        <div className="op-toggle" aria-label={title + " period"}>
          {["Monthly", "Cumulative"].map((v, i) => (
            <button
              key={v}
              aria-pressed={cumulative === Boolean(i)}
              onClick={() => setCumulative(Boolean(i))}
            >
              {v}
            </button>
          ))}
        </div>
      </header>
      {latest ? (
        <>
          <strong>
            <Reading value={format(latest.value)} />
          </strong>
          <small>
            {cumulative ? "Through " : "Period ending in "}
            {date(latest.date)}
            {latest.date === openMonth ? " · partial month" : ""}
          </small>
          <Plot
            key={String(cumulative)}
            bars={!currency && !cumulative}
            label={title}
            formatDate={date}
            format={format}
            points={points}
            pinned={chosen}
            onChoose={detail ? setChosen : undefined}
          />
          {priorWindow.length > 0 && (
            <div className="instrument-key">
              <span className="prior">Dashed line · Previous {priorWindow.length} months</span>
            </div>
          )}
          {detail && (
            <div className="period-ledger">
              <label>
                Period breakdown{" "}
                <select
                  aria-label={title + " period breakdown"}
                  value={chosen ?? ""}
                  onChange={(e) => setChosen(e.target.value || null)}
                >
                  <option value="">Select month</option>
                  {data.map((p) => (
                    <option key={p.month} value={p.month}>
                      {date(p.month)}
                    </option>
                  ))}
                </select>
              </label>
              {chosen && (
                <ul>
                  {detail
                    .filter((r) => r.month === chosen)
                    .map((r, i) => (
                      <li key={i}>
                        {r.href ? <Link href={r.href}>{r.name} →</Link> : <span>{r.name}</span>}
                        <strong>{format(r.value)}</strong>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </>
      ) : (
        <p>Earlier verified periods are included in the total. No period closed in the last 12 months.</p>
      )}
    </section>
  );
}
const axisDate = (day: string) =>
  new Date(day).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export function Volume({
  flows,
  range,
  end,
  compact = false,
  comparisonMax,
  organization,
  internal = false,
}: {
  flows: Flow[];
  range: number;
  end: string;
  compact?: boolean;
  comparisonMax?: number;
  organization?: { id: string; name: string };
  internal?: boolean;
}) {
  const workflow = compact && flows.length === 1 ? flows[0] : null;
  const workflowName = workflow && (organization ? organization.name + " · " : "") + workflow.name;
  const [rate, setRate] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const latest = flows
    .map((f) => f.reported)
    .filter((s): s is string => !!s)
    .sort()
    .at(-1);
  const age = latest ? Date.now() - Date.parse(latest) : Infinity;
  const { points } = executionWindow(flows, range, end, true);
  const stats = periodUsage(flows, range, end);
  const plotted = points.map((p) => ({
    date: p.day,
    value: rate ? (100 * p.ok) / (p.ok + p.failed || 1) : p.runs,
    missing: rate && !p.ok && !p.failed,
    failure: rate ? undefined : p.failed,
    details: [
      p.runs + (p.runs === 1 ? " execution" : " executions"),
      p.ok + " successful · " + p.failed + " failed",
      p.ok + p.failed ? number((100 * p.ok) / (p.ok + p.failed)) + "% successful" : "No completed executions",
    ],
  }));
  return (
    <section className={"op-volume" + (compact ? " dash-wide" : "")}>
      <div>
        <header>
          {workflow ? (
            <h3>
              {internal && !organization ? workflowName : (
                <Link href={organization
                  ? "/internal/workflows/" + workflow.id + "?organizationId=" + organization.id + "&range=" + range
                  : "/workflows/" + workflow.id + "?range=" + range}>{workflowName}</Link>
              )}
            </h3>
          ) : <h2>{rate ? "Success rate" : "Execution volume"}</h2>}
          {!compact && (
            <div className="op-toggle">
              {["Executions", "Success rate"].map((v, i) => (
                <button key={v} aria-pressed={rate === Boolean(i)} onClick={() => setRate(Boolean(i))}>
                  {v}
                </button>
              ))}
            </div>
          )}
        </header>
        <div className="instrument-summary">
          <strong>
            <Reading value={rate ? asPercent(stats.reliability) : number(stats.runs)} />
          </strong>
          <span>
            {rate ? "of completed runs" : "executions"} in {range} days
          </span>
        </div>
      </div>
      {stats.runs && (!rate || stats.reliability != null) ? (
        <div>
          <Plot
            key={range + String(rate)}
            pinned={day}
            onChoose={internal ? undefined : setDay}
            fresh={age >= 0 && age < 3600000}
            label={workflow ? workflowName + " executions" : rate ? "Success rate" : "Executions"}
            scaleMax={comparisonMax}
            wholeTicks={compact}
            formatDate={axisDate}
            format={rate ? asPercent : number}
            points={plotted}
          />
          <div className="instrument-legend">
            <div className="instrument-key">
              <span>{rate ? "Success rate" : "Total executions"}</span>
              {!rate && <span>Failures</span>}
              <small>UTC · Today is partial</small>
            </div>
            {day && !internal && (
              <Link
                href={
                  "/activity?day=" +
                  day +
                  (flows.length === 1 ? "&workflow=" + encodeURIComponent(flows[0].id) : "") +
                  "#activity-workflow-title"
                }
              >
                Inspect executions for {axisDate(day)} →
              </Link>
            )}
            <details>
              <summary>Daily execution counts{workflow && <span className="sr-only"> for {workflowName}</span>}</summary>
              {points
                .filter((p) => p.runs)
                .map((p) => (
                  <p key={p.day}>
                    {p.day} · {p.runs} executions · {p.ok} successful · {p.failed} failed
                  </p>
                ))}
            </details>
          </div>
        </div>
      ) : (
        <div className="dash-empty">
          <p>No {rate ? "completed " : ""}executions reported in this period.</p>
        </div>
      )}
    </section>
  );
}
