import { valueLabel, type WorkspaceAnalytics } from "./analytics.ts";

export type Estimate = {
  kind: "minutes" | "usd";
  unit: string;
  low: number;
  high: number;
  count: number;
  days: ValueDay[];
};
export type PublishedEstimate = Estimate & { workflow: string };
export type ValueEditorData = {
  listed: boolean;
  runs: number;
  rules: (PublishedEstimate & { stage: "draft" | "published" })[];
};

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export function rateTotal(rate: number, units: number) {
  return (Math.round(rate * 100) * units) / 100;
}
export function estimateRange(rule: Estimate, units = 1) {
  const format = (n: number) => (rule.kind === "minutes" ? number : dollars).format(rateTotal(n, units));
  const range = units === 0 || rule.low === rule.high ? format(rule.low) : format(rule.low) + "–" + format(rule.high);
  return range + (rule.kind === "minutes" ? " min" : "");
}
export function runLabel(count: number) {
  return number.format(count) + (count === 1 ? " run" : " runs");
}

export function estimateDisplay(rule: Estimate, period = "to date") {
  return {
    value: estimateRange(rule, rule.count),
    note: (rule.kind === "minutes" ? "Estimated manual time" : "Estimated value") + " · " + period,
    calculation: estimateRange(rule) + " per run × " + runLabel(rule.count),
  };
}

// Only combine fixed per-run minutes within a single client's selected window.
// Portfolio, mixed-unit and realized totals keep their separate reporting rules.
export function clientPeriodValue(data: WorkspaceAnalytics, start: string, end: string, period: string) {
  if (data.amounts.length) return dashboardValue(data);
  const rates = new Map<string, Estimate>();
  for (const flow of data.flows) {
    if (flow.estimate) rates.set(flow.id, valueWindow(flow.estimate, start, end));
  }
  const estimates = [...rates.values()];
  if (estimates.length && estimates.every((r) => r.kind === "minutes" && r.low === r.high)) {
    const hundredths = estimates.reduce((sum, r) => sum + Math.round(r.low * 100) * r.count, 0);
    const hours = Math.floor(hundredths / 6000);
    const minutes = (hundredths % 6000) / 100;
    const runs = estimates.reduce((sum, r) => sum + r.count, 0);
    return {
      value: hours ? number.format(hours) + "h" + (minutes ? " " + number.format(minutes) + "m" : "")
        : number.format(minutes) + " min",
      note: "Estimated gross manual time · " + runLabel(runs),
    };
  }
  if (estimates.length === 1) return estimateDisplay(estimates[0], period);
  return dashboardValue(data);
}

export function dashboardValue(data: WorkspaceAnalytics) {
  if (data.amounts.length) return { value: valueLabel(data.amounts), note: "Verified · to date" };
  const estimates = data.flows.flatMap((f) => (f.estimate ? [f.estimate] : []));
  if (estimates.length === 1) return estimateDisplay(estimates[0]);
  if (estimates.length) return { value: estimates.length + " estimates", note: "See value by workflow" };
  return { value: "Pending", note: "No rate set" };
}

export type ValueDay = { day: string; units: number; failed: number };

// Filter UTC execution days before computing the running total.
export function valueWindow(rule: Estimate, start?: string, end?: string): Estimate {
  const days = rule.days.filter((row) => (!start || row.day >= start) && (!end || row.day <= end));
  return { ...rule, days, count: days.reduce((n, row) => n + row.units, 0) };
}

export function valueTimeline(rule: Estimate) {
  if (!rule.days.length) return [];
  const days = rule.days;
  const monthly = Date.parse(days.at(-1)!.day) - Date.parse(days[0].day) > 90 * 86400000;
  const counts = new Map<string, number>();
  for (const { day, units } of days) {
    const date = monthly ? day.slice(0, 7) + "-01" : day;
    counts.set(date, (counts.get(date) ?? 0) + units);
  }
  const rows = [];
  let cumulative = 0;
  const date = new Date(counts.keys().next().value!);
  // Gaps are days without recorded runs.
  while (date.toISOString().slice(0, 10) <= days.at(-1)!.day) {
    const key = date.toISOString().slice(0, 10);
    const units = counts.get(key) ?? 0;
    cumulative += units;
    rows.push({ date: key, units, cumulative, monthly });
    if (monthly) date.setUTCMonth(date.getUTCMonth() + 1);
    else date.setUTCDate(date.getUTCDate() + 1);
  }
  return rows;
}
