import { estimateRange, valueWindow } from "./workflow-value.ts";
import { health, usage, timeGroups, number, type Flow, type WorkspaceAnalytics } from "./analytics.ts";
import { connectionState } from "../workflow-observability/types.ts";

export const todayUTC = () => new Date().toISOString().slice(0, 10);
export const offsetDay = (day: string, delta: number) =>
  new Date(Date.parse(day) + delta * 86400000).toISOString().slice(0, 10);
export const periodDays = (value?: string) => (value === "7" ? 7 : value === "90" ? 90 : 30);
export const asPercent = (v: number | null) => (v == null ? "Pending" : number(v) + "%");
export const liveCount = (flows: Flow[]) =>
  flows.filter((f) => ["connected", "degraded"].includes(connectionState(f.state, f.reported))).length;
export function periodUsage(flows: Flow[], range: number, end: string) {
  const start = offsetDay(end, 1 - range);
  const window = (from: string, to: string) =>
    usage(flows.map((f) => ({ ...f, days: f.days.filter((d) => d.day && d.day >= from && d.day <= to) })));
  const current = window(start, end);
  // Only the last 90 UTC dates are retained separately by workspace_analytics.
  const prior = range * 2 <= 90 ? window(offsetDay(start, -range), offsetDay(start, -1)) : null;
  return { ...current, prior, start, end };
}
export function groupOf(flow: Flow) {
  const status = health(flow);
  return status === "Healthy" ? "Healthy" : status === "Needs attention" ? "Issues" : "Monitoring";
}
export function timeLabel(data: WorkspaceAnalytics, month?: string) {
  const groups = timeGroups(data)
    .map(([name, rows]) => ({ name, rows: rows.filter((r) => !month || r.month === month) }))
    .filter((g) => g.rows.length);
  if (!groups.length) {
    const rates = data.flows.flatMap((f) => (f.estimate?.kind === "minutes" ? [f.estimate] : []));
    if (!month && rates.length === 1)
      return { value: estimateRange(rates[0]), note: "Estimated per " + rates[0].unit };
    if (!month && rates.length > 1) return { value: rates.length + " estimates", note: "See workflow rates" };
    return { value: "Pending", note: "Awaiting evidence" };
  }
  if (groups.length > 1) return { value: groups.length + " measures", note: "See time by measure" };
  return { value: number(groups[0].rows.reduce((n, v) => n + v.value, 0)) + " h", note: groups[0].name };
}
export function byMonth(data: WorkspaceAnalytics, count: number) {
  if (!count) return data;
  const d = new Date(data.month);
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1 - count, 1))
    .toISOString()
    .slice(0, 10);
  const within = (r: { month: string | null }) => !!r.month && r.month >= first && r.month <= data.month;
  return {
    ...data,
    amounts: data.amounts.filter(within),
    time: data.time.filter(within),
    flows: data.flows.map((f) =>
      f.estimate?.automatic
        ? {
            ...f,
            estimate: valueWindow(
              f.estimate,
              first,
              new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10),
            ),
          }
        : f,
    ),
  };
}
export function rollup(sources: WorkspaceAnalytics[]): WorkspaceAnalytics {
  return {
    flows: sources.flatMap((s) => s.flows),
    amounts: sources.flatMap((s) => s.amounts),
    time: sources.flatMap((s) => s.time),
    issues: sources.reduce((n, s) => n + s.issues, 0),
    month: sources[0]?.month ?? todayUTC().slice(0, 7) + "-01",
  };
}

// A prior series needs two fully recorded, non-overlapping windows in the same value group.
export function previousWindow(
  months: string[],
  records: { month: string; value: number }[],
  count: number,
  openMonth: string,
) {
  if (!count || months.length !== count || months.at(-1)! >= openMonth) return [];
  const start = new Date(months[0]);
  const at = (i: number) =>
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1)).toISOString().slice(0, 10);
  const previous = [];
  let cumulative = 0;
  for (let i = 0; i < count; i++) {
    const row = records.find((r) => r.month === at(i - count));
    if (!row || months[i] !== at(i)) return [];
    cumulative += row.value;
    previous.push({ month: row.month, value: row.value, cumulative });
  }
  return previous;
}
