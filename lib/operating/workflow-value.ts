import { valueLabel, type WorkspaceAnalytics } from "./analytics.ts";

export type Estimate = {
  kind: "minutes" | "usd";
  unit: string;
  low: number;
  high: number;
  count: number | null;
  automatic: boolean;
  days?: ValueDay[];
};
export type PublishedEstimate = Estimate & { workflow: string };
export type ValueEditorData = {
  listed: boolean;
  rules: (PublishedEstimate & {
    stage: "draft" | "published";
    metric: string | null;
    version: number | null;
  })[];
  sources: { metric: string; version: number; name: string; count: number }[];
};

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export function rateTotal(rate: number, units: number) {
  return (Math.round(rate * 100) * units) / 100;
}
export function estimateRange(rule: Estimate, units = 1) {
  const format = (n: number) => (rule.kind === "minutes" ? number : dollars).format(rateTotal(n, units));
  const range = rule.low === rule.high ? format(rule.low) : format(rule.low) + "–" + format(rule.high);
  return range + (rule.kind === "minutes" ? " min" : "");
}
export function estimateDisplay(rule: Estimate) {
  const rate = estimateRange(rule) + " per " + rule.unit;
  const basis = rule.kind === "minutes" ? "Estimated manual time" : "Estimated savings";
  const count = rule.count;
  return {
    value: count ? estimateRange(rule, count) : rate,
    note: count ? basis + " · to date" : basis + " · per unit",
    calculation: count
      ? rate + " × " + number.format(count) + (rule.automatic ? " qualifying runs" : " units")
      : rate + " · volume pending",
  };
}

// Different workflows may overlap. Never sum their estimates or add them to realized amounts.
export function dashboardValue(data: WorkspaceAnalytics) {
  if (data.amounts.length) return { value: valueLabel(data.amounts), note: "Verified · to date" };
  const estimates = data.flows.flatMap((f) => (f.estimate ? [f.estimate] : []));
  if (estimates.length === 1) return estimateDisplay(estimates[0]);
  if (estimates.length) return { value: estimates.length + " estimates", note: "See value by workflow" };
  return { value: "Pending", note: "No published value yet" };
}

export type ValueDay = { day: string; units: number };

// Scope the evidence before accumulating. Undated manual totals cannot be prorated.
export function valueWindow(rule: Estimate, start?: string, end?: string): Estimate {
  if (!rule.automatic || !rule.days) return rule;
  const days = rule.days.filter((row) => (!start || row.day >= start) && (!end || row.day <= end));
  return { ...rule, days, count: days.reduce((n, row) => n + row.units, 0) || null };
}

export function valueTimeline(rule: Estimate) {
  if (!rule.automatic || !rule.days?.length) return [];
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
  // Gaps mean zero recorded qualifying units, not zero work performed.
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
