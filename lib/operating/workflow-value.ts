import { valueLabel, type WorkspaceAnalytics } from "./analytics.ts";

export type Estimate = {
  kind: "minutes" | "usd";
  unit: string;
  low: number;
  high: number;
  count: number | null;
  automatic: boolean;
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
export function estimateRange(rule: Estimate, units = 1) {
  const format = (n: number) =>
    (rule.kind === "minutes" ? number : dollars).format((Math.round(n * 100) * units) / 100);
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
