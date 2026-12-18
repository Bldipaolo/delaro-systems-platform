"use client";

import { useState } from "react";
import Link from "next/link";
import { number } from "@/lib/operating/analytics";
import {
  estimateRange,
  rateTotal,
  valueTimeline,
  valueWindow,
  type Estimate,
} from "@/lib/operating/workflow-value";
import { Plot } from "./plot";
import { MetricCard } from "./ui";
import { MeasureSpark } from "./spark";

const stamp = (s: string, monthly = false) =>
  new Date(s).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    ...(monthly ? { year: "2-digit" } : { day: "numeric" }),
  });
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

export function ValueHistory({ rule, volume = false }: { rule: Estimate; volume?: boolean }) {
  const [cumulative, setCumulative] = useState(!volume);
  const timeline = valueTimeline(rule);
  const monthly = timeline[0]?.monthly;
  const time = rule.kind === "minutes";
  const title = volume ? "Qualifying runs" : time ? "Estimated manual time" : "Estimated savings";
  const points = timeline.map(({ date, units, cumulative: total }) => {
    const n = cumulative ? total : units;
    return {
      date,
      value: volume ? n : rateTotal(rule.high, n),
      lower: !volume && rule.high !== rule.low ? rateTotal(rule.low, n) : undefined,
      details: [
        number(n) + (n === 1 ? " qualifying run" : " qualifying runs"),
        estimateRange(rule, n) + " estimated",
        cumulative ? "Cumulative" : monthly ? "Monthly" : "Daily",
      ],
    };
  });
  return (
    <section className="panel dash-trends live-history">
      <div className="panel-head">
        <h2>{title}</h2>
        <div className="op-toggle" role="group" aria-label={title + " period"}>
          <button aria-pressed={!cumulative} onClick={() => setCumulative(false)}>
            {monthly ? "Monthly" : "Daily"}
          </button>
          <button aria-pressed={cumulative} onClick={() => setCumulative(true)}>
            Cumulative
          </button>
        </div>
      </div>
      {points.length ? (
        <>
          <div className="instrument-key">
            {volume
              ? "Distinct successful runs with qualifying evidence"
              : rule.low === rule.high
                ? estimateRange(rule) + " per " + rule.unit
                : "Solid line · high estimate  /  Dashed line · low estimate"}
          </div>
          <Plot
            key={String(cumulative)}
            wholeTicks={volume || (time && rule.high>=1)}
            bars={volume && !cumulative}
            points={points}
            label={title}
            formatDate={(s) => stamp(s, monthly)}
            format={(n) => (volume ? number(n) : time ? number(n) + " min" : usd.format(n))}
          />
        </>
      ) : (
        <p className="dash-empty">No qualifying runs recorded in this period.</p>
      )}
    </section>
  );
}

export function Calculation({ rule, scope }: { rule: Estimate; scope: string }) {
  return (
    <section className="panel calculation">
      <h2>How value is calculated</h2>
      <p>
        {estimateRange(rule)} per {rule.unit}
        {!!rule.count && (
          <>
            {" "}
            × {number(rule.count)} qualifying runs = <strong>{estimateRange(rule, rule.count)}</strong>
          </>
        )}
      </p>
      <p>
        Each successful run counts once when a matching production measurement arrives. Tests, duplicates,
        rejected and excluded readings are left out.
      </p>
      <p>
        {scope} · Current rate applied to qualifying history.{" "}
        {rule.kind === "minutes"
          ? "Estimated manual effort before review and editing. Net savings depend on the remaining human work."
          : "Estimated savings are separate from verified financial results."}
      </p>
      {!!rule.days?.length && (
        <details>
          <summary>Daily evidence · {rule.days.length} recorded days</summary>
          <table>
            <thead>
              <tr>
                <th>Date (UTC)</th>
                <th>Runs</th>
                <th>Estimate</th>
              </tr>
            </thead>
            <tbody>
              {rule.days
                .slice()
                .reverse()
                .map(({ day, units }) => (
                  <tr key={day}>
                    <th scope="row">{day}</th>
                    <td>{units}</td>
                    <td>{estimateRange(rule, units)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}

export function LiveImpact({
  rule,
  month,
  scope,
  name,
  href,
}: {
  rule: Estimate;
  month: string;
  scope: string;
  name: string;
  href?: string;
}) {
  const current = valueWindow(rule, month);
  const timeline = valueTimeline(rule);
  const latest = rule.days?.at(-1)?.day;
  return (
    <>
      <header className="panel-head live-title">
        <h2>{href ? <Link href={href}>{name} →</Link> : name}</h2>
        <small>{latest ? "Last qualifying run · " + latest + " UTC" : "Awaiting qualifying evidence"}</small>
      </header>
      <dl className="cards impact-band">
        <MetricCard
          label={rule.kind === "minutes" ? "Estimated manual time" : "Estimated savings"}
          value={rule.count ? estimateRange(rule, rule.count) : "Pending"}
          note={scope}
        >
          <MeasureSpark label="Cumulative qualifying runs" values={timeline.map((p) => p.cumulative)} />
        </MetricCard>
        <MetricCard
          label="This month"
          value={current.count ? estimateRange(rule, current.count) : "Pending"}
          note={
            current.count
              ? number(current.count) + " qualifying runs · estimate"
              : "No qualifying runs recorded"
          }
        />
        <MetricCard
          label="Qualifying runs"
          value={number(rule.count ?? 0)}
          note={estimateRange(rule) + " per " + rule.unit}
        />
      </dl>
      <div className="dash-analysis">
        <ValueHistory rule={rule} />
        <ValueHistory rule={rule} volume />
      </div>
      <Calculation rule={rule} scope={scope} />
    </>
  );
}
