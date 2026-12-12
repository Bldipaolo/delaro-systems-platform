import type { ClientWorkflow, WorkflowExecution } from "@/lib/workflow-observability/types";

export type WorkflowPeriod = "today" | "7d" | "30d";

export type WorkflowSeriesPoint = {
  date: string;
  label: string;
  successful: number;
  failed: number;
  running: number;
  total: number;
  averageDurationMs: number | null;
};

export type WorkflowAnalytics = {
  executions: WorkflowExecution[];
  total: number;
  successful: number;
  failed: number;
  running: number;
  successRate: number | null;
  averageDurationMs: number | null;
  series: WorkflowSeriesPoint[];
};

export function executionTimestamp(execution: WorkflowExecution) {
  return execution.finishedAt ?? execution.startedAt ?? execution.lastEventAt;
}

export function periodStart(period: WorkflowPeriod, now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === "7d") start.setDate(start.getDate() - 6);
  if (period === "30d") start.setDate(start.getDate() - 29);
  return start;
}

function dateKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function workflowAnalytics(
  workflows: ClientWorkflow[],
  period: WorkflowPeriod,
  now = new Date(),
): WorkflowAnalytics {
  const start = periodStart(period, now).getTime();
  const end = now.getTime();
  const executions = workflows
    .flatMap((workflow) => workflow.executions)
    .filter((execution) => {
      const timestamp = Date.parse(executionTimestamp(execution));
      return Number.isFinite(timestamp) && timestamp >= start && timestamp <= end;
    })
    .sort((a, b) => Date.parse(executionTimestamp(b)) - Date.parse(executionTimestamp(a)));

  const successful = executions.filter((execution) => execution.status === "successful").length;
  const failed = executions.filter((execution) => execution.status === "failed").length;
  const running = executions.filter((execution) => execution.status === "running").length;
  const completed = successful + failed;
  const durations = executions.flatMap((execution) => execution.durationMs === null ? [] : [execution.durationMs]);

  const dayCount = period === "today" ? 1 : period === "7d" ? 7 : 30;
  const byDate = new Map<string, WorkflowSeriesPoint>();
  for (let offset = 0; offset < dayCount; offset += 1) {
    const date = new Date(periodStart(period, now));
    date.setDate(date.getDate() + offset);
    const key = dateKey(date);
    byDate.set(key, {
      date: key,
      label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date),
      successful: 0,
      failed: 0,
      running: 0,
      total: 0,
      averageDurationMs: null,
    });
  }

  const durationsByDate = new Map<string, number[]>();
  for (const execution of executions) {
    const date = new Date(executionTimestamp(execution));
    const key = dateKey(date);
    const point = byDate.get(key);
    if (!point) continue;
    point.total += 1;
    if (execution.status === "successful") point.successful += 1;
    if (execution.status === "failed") point.failed += 1;
    if (execution.status === "running") point.running += 1;
    if (execution.durationMs !== null) durationsByDate.set(key, [...(durationsByDate.get(key) ?? []), execution.durationMs]);
  }
  for (const [key, values] of durationsByDate) {
    const point = byDate.get(key);
    if (point) point.averageDurationMs = values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  return {
    executions,
    total: executions.length,
    successful,
    failed,
    running,
    successRate: completed ? successful / completed : null,
    averageDurationMs: durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null,
    series: [...byDate.values()],
  };
}

function timestamp(value: string | null) {
  return value ? Date.parse(value) || 0 : 0;
}

// Summary timestamps cover successes outside the loaded execution page.
export function unresolvedFailure(workflow: Pick<ClientWorkflow,"lastSuccessAt"|"lastFailureAt"|"executions"|"lastExecutionStatus">) {
  let success = timestamp(workflow.lastSuccessAt);
  let failure: WorkflowExecution | undefined;
  for (const execution of workflow.executions) {
    const at = timestamp(execution.lastEventAt);
    if (execution.status === "successful") success = Math.max(success, at);
    if (execution.status === "failed" && (!failure || at > timestamp(failure.lastEventAt))) failure = execution;
  }
  const failedAt = Math.max(timestamp(workflow.lastFailureAt), timestamp(failure?.lastEventAt ?? null));
  if (failedAt <= success || workflow.lastExecutionStatus === "successful") return null;
  return { execution: failure && timestamp(failure.lastEventAt) >= failedAt ? failure : null, failedAt };
}

export function workflowAttention(workflows: ClientWorkflow[]) {
  return workflows.flatMap(workflow => {
    const failure = unresolvedFailure(workflow);
    return failure?.execution ? [{workflow, execution:failure.execution}] : [];
  }).sort((a,b)=>timestamp(b.execution.lastEventAt)-timestamp(a.execution.lastEventAt));
}

export function publishedActionSignal(signal: { visibility:string; status:string; signalType:string }) {
  return signal.visibility === "client_visible" && ["active","monitoring","acknowledged"].includes(signal.status)
    && signal.signalType !== "metric_improvement";
}

export function isFailureSignal(signal: {signalType:string}) {
  return ["workflow_repeated_failures","workflow_failure_rate"].includes(signal.signalType);
}

export function clientWorkflowAttention(workflows: ClientWorkflow[], incidents: {workflowId:string|null}[], signals: import("../operational-intelligence/view-types").OperationalSignalView[]) {
  const covered = new Set(incidents.map(i=>i.workflowId).filter(Boolean));
  const active = signals.filter(publishedActionSignal);
  const visibleSignals = active.filter(s=>!(isFailureSignal(s) && covered.has(s.workflowId)));
  const failures = workflows.flatMap(workflow=>{
    if (covered.has(workflow.id) || visibleSignals.some(s=>s.workflowId===workflow.id && isFailureSignal(s))) return [];
    const failure = unresolvedFailure(workflow);
    return failure ? [{workflow,...failure}] : [];
  }).sort((a,b)=>b.failedAt-a.failedAt);
  return {active,visibleSignals,failures};
}
