export type ActionRecord = {
  section: "action" | "work" | "outcome";
  kind: string;
  record_id: string;
  title: string;
  subject: string;
  reason: string;
  href: string;
  severity: string | null;
  changed_at: string | null;
  priority: number;
  total: number;
};
export type ClientWorkspace = { id: string; name: string; records: ActionRecord[] };
const severityOrder = ["critical", "high", "medium", "low"];

export function compareRecords(a: ActionRecord, b: ActionRecord) {
  const severity = (r: ActionRecord) => severityOrder.includes(r.severity ?? "") ? severityOrder.indexOf(r.severity!) : 4;
  return a.priority - b.priority || severity(a) - severity(b)
    || (b.changed_at ?? "").localeCompare(a.changed_at ?? "") || a.record_id.localeCompare(b.record_id);
}

export function sectionCount(records: ActionRecord[], section: ActionRecord["section"]) {
  const totals = new Map(records.filter(r => r.section === section).map(r => [r.kind, Number(r.total)]));
  return [...totals.values()].reduce((sum,n) => sum+n,0);
}

export function clientState(rows: ActionRecord[]) {
  const has = (kind: string) => rows.some(r => r.kind === kind);
  if (has("incident") || has("signal") || has("workflow_failure")) return "Needs attention";
  if (has("source")) return "Data unavailable";
  if (has("investigation")) return "Under investigation";
  if (rows.some(r => r.kind === "implementation" && !["Deployed","Monitoring"].includes(r.title))) return "Improvement in progress";
  if (has("comparison")) return "Measuring result";
  return has("workflow") ? "Monitoring" : "No monitored workflows";
}
