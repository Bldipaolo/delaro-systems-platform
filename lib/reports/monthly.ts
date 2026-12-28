import { money, number, usage, valueGroups, type WorkspaceAnalytics } from "../operating/analytics.ts";
import { estimateRange, rateTotal, runLabel } from "../operating/workflow-value.ts";

export type Issue = { title: string; started: string; resolved: string | null };
export type Delivery = { name: string; date: string };
export type ReportInputs = {
  organization: string;
  demo: boolean;
  analytics: WorkspaceAnalytics;
  issues: Issue[];
  deliveries: Delivery[];
};

export function reportMonths(today: string) {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) =>
    new Date(Date.UTC(year, month - 1 - i, 1)).toISOString().slice(0, 7),
  );
}
export function reportPeriod(request: string | undefined, today: string) {
  const months = reportMonths(today);
  const month = request ?? months[1];
  if (!months.includes(month)) return null;
  const start = month + "-01";
  const next = new Date(start);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const partial = month === months[0];
  const end = partial ? today : new Date(next.getTime() - 86400000).toISOString().slice(0, 10);
  const until = new Date(Date.parse(end) + 86400000).toISOString().slice(0, 10);
  return { month, start, end, until, partial, months };
}
export type Period = NonNullable<ReturnType<typeof reportPeriod>>;
export function monthName(month: string) {
  return new Date(month + "-01").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
const percent = (v: number | null) => (v === null ? "—" : number(v) + "%");
const duration = (low: number, high: number) => {
  const unit = low >= 60 ? "h" : "min";
  const formatted = (minutes: number) => number(unit === "h" ? minutes / 60 : minutes);
  return formatted(low) + (low === high ? "" : "–" + formatted(high)) + " " + unit;
};
const noun = (n: number, word: string) => number(n) + " " + word + (n === 1 ? "" : "s");
export function monthlyReport(input: ReportInputs, period: Period, generated: string) {
  const { organization, analytics, demo } = input;
  const { start, end, month } = period;
  const inside = (date: string | null) => date !== null && date >= start && date <= end;
  const active = analytics.flows
    .map((flow) => ({ ...flow, days: flow.days.filter((d) => inside(d.day)) }))
    .filter((f) => f.days.some((d) => d.runs > 0));
  const total = usage(active);
  const rows = active
    .map((flow) => {
      const stats = usage([flow]);
      const rate = flow.estimate;
      const timed = rate?.kind === "minutes";
      const low = timed ? rateTotal(rate.low, stats.runs) : 0;
      const high = timed ? rateTotal(rate.high, stats.runs) : 0;
      return {
        id: flow.id,
        name: flow.name,
        ...stats,
        success: percent(stats.reliability),
        estimate: !rate ? "—" : timed ? duration(low, high) : estimateRange(rate, stats.runs),
        basis: rate ? estimateRange(rate) + " per run" : null,
        timed,
        low,
        high,
      };
    })
    .sort((a, b) => b.runs - a.runs || a.name.localeCompare(b.name));
  const timed = rows.filter((f) => f.timed);
  const covered = timed.reduce((n, f) => n + f.runs, 0);
  const minutes = (key: "low" | "high") => timed.reduce((n, f) => n + Math.round(f[key] * 100), 0) / 100;
  const time = timed.length ? duration(minutes("low"), minutes("high")) : "Pending";
  const daily = Array.from({ length: Number(end.slice(-2)) }, (_, index) => ({
    day: index + 1,
    runs: 0,
  }));
  for (const flow of active)
    for (const d of flow.days) daily[Number(d.day!.slice(-2)) - 1].runs += d.runs;

  // Only the verified, aggregation-approved projection. Keep benefit categories
  // and currencies separate and never add a per-run estimate to a realized amount.
  const values = valueGroups(analytics.amounts.filter((a) => a.month === start))
    .map((group) => {
      const { category, currency } = group[0];
      const label = category.replaceAll("_", " ");
      return {
        name: label.charAt(0).toUpperCase() + label.slice(1),
        currency,
        value: money(
          group.reduce((sum, row) => sum + row.amount, 0),
          currency,
        ),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.currency.localeCompare(b.currency));
  const opened = input.issues.filter((i) => inside(i.started));
  const resolved = input.issues.filter((i) => inside(i.resolved));
  const issues = input.issues
    .filter((i) => inside(i.started) || inside(i.resolved))
    .map((i) => ({
      title: i.title,
      detail: [
        inside(i.started) ? "Opened " + i.started : null,
        inside(i.resolved) ? "Resolved " + i.resolved : null,
      ]
        .filter(Boolean)
        .join(" · "),
    }));
  const deliveries = input.deliveries.filter((d) => inside(d.date));
  const outstanding = opened.filter((i) => !inside(i.resolved));
  const hasActivity = !!(rows.length || values.length || issues.length || deliveries.length);
  const recommendations: string[] = [];
  if (outstanding.length)
    recommendations.push(
      "Check the latest update on “" + outstanding[0].title + "” and confirm who will follow up.",
    );
  const failed = rows.filter((r) => r.failed).sort((a, b) => b.failed - a.failed)[0];
  if (failed)
    recommendations.push(
      "Review " +
        noun(failed.failed, "failed run") +
        " for " +
        failed.name +
        " and check for a repeated cause.",
    );
  const missing = rows.find((r) => !r.basis);
  if (missing)
    recommendations.push(
      "Ask the team how long one manual task takes for " + missing.name + " before estimating savings.",
    );
  if (!recommendations.length)
    recommendations.push(
      rows.length
        ? "Review a sample of " +
            rows[0].name +
            " runs with the team to confirm the work meets their expectations."
        : "Confirm whether any workflows were expected to run during this period and check their reporting if needed.",
    );
  const activity = rows.length
    ? noun(rows.length, "workflow") +
      " recorded " +
      runLabel(total.runs) +
      ". " +
      (total.ok + total.failed
        ? number(total.ok) + " succeeded and " + number(total.failed) + " failed. "
        : "") +
      (total.runs > total.ok + total.failed
        ? number(total.runs - total.ok - total.failed) + " had another status. "
        : "") +
      (covered
        ? "The estimated manual time saved was " + time + " across " + runLabel(covered) + "."
        : "")
    : "No workflow runs were recorded for this period.";
  const summary = [
    activity.trim(),
    values.length === 1
      ? "Verified " + values[0].name.toLowerCase() + " totaled " + values[0].value + "."
      : "",
    deliveries.length ? noun(deliveries.length, "improvement") + " went live." : "",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    organization,
    demo,
    generated,
    period,
    title: monthName(month),
    summary,
    hasActivity,
    rows,
    total,
    success: percent(total.reliability),
    time,
    covered,
    daily,
    values,
    issues,
    opened: opened.length,
    resolved: resolved.length,
    deliveries,
    recommendations,
    notes: [
      "Success rate uses successful and failed runs only. A dash means no result is available.",
      "Estimates apply current published rates to all runs, including failures. Time saved is an estimate of manual work. Actual savings may differ.",
      "Verified amounts appear in the month their measurement period ended. Reports reflect currently shared records.",
    ],
  };
}
export type MonthlyReport = ReturnType<typeof monthlyReport>;
