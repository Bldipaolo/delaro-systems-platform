import test from "node:test";
import assert from "node:assert/strict";
import {
  dailyVolumePeak,
  selectedWorkflowIds,
  workflowFilterQuery,
  workflowSelectionParam,
} from "../lib/operating/workflow-selection.ts";
import { workflowScope } from "../lib/operating/workflow-scope.ts";
import { periodUsage } from "../lib/operating/dashboard.ts";
import { executionWindow } from "../lib/operating/analytics.ts";

const end = "2026-12-18";
const run = (day, runs, failed = 0) => ({ day, runs, ok: runs - failed, failed });
const flows = [
  { id: "a", name: "Agent", days: [run("2026-12-01", 40), run(end, 10, 2)] },
  { id: "b", name: "Agent", days: [run(end, 15, 2)] },
  { id: "c", name: "Empty", days: [] },
];
const data = { flows, amounts: [], time: [] };

test("workflow filters round-trip all, multiple, one and empty selections", () => {
  for (const ids of [["a", "b", "c"], ["a", "c"], ["b"], []]) {
    assert.deepEqual(selectedWorkflowIds(flows, workflowSelectionParam(ids, flows.length)), ids);
  }
  assert.deepEqual(selectedWorkflowIds(flows, ["c,a", "a", "unknown"]), ["a", "c"]);
  assert.deepEqual(selectedWorkflowIds(flows, "other-org"), []);
  assert.deepEqual(selectedWorkflowIds(flows, ""), []);
  assert.deepEqual(selectedWorkflowIds([], "a"), []);
});

test("chart scales follow individual daily peaks and the selected period, never the combined volume", () => {
  const selected = workflowScope(data, selectedWorkflowIds(flows, "a,b")).flows;
  assert.equal(dailyVolumePeak(selected, 30, end), 40);
  assert.equal(dailyVolumePeak(selected, 7, end), 15);
  assert.equal(dailyVolumePeak([flows[0]], 7, end), 10);
  assert.equal(dailyVolumePeak([], 90, end), 0);
  assert.deepEqual(
    selected.map((f) => periodUsage([f], 30, end).runs),
    [50, 15],
  );
  assert.deepEqual(
    selected.map((f) => executionWindow([f], 7, end, true).points.at(-1).runs),
    [10, 15],
  );
  assert.equal(periodUsage(selected, 7, end).runs, 25);
  assert.equal(periodUsage(data.flows, 30, end).runs, 65);
});

test("select all removes the empty selection and preserves other filters", () => {
  const ids = ["a", "b"];
  const cleared = workflowFilterQuery("", [], ids.length);
  assert.equal(cleared, "workflows=none");
  assert.equal(workflowFilterQuery(cleared, ids, ids.length), "");
  assert.equal(workflowFilterQuery("months=6&" + cleared, ids, ids.length), "months=6");
  assert.equal(
    workflowFilterQuery("client=x&forClient=x&range=7&q=pending&workflows=a", ids, ids.length),
    "client=x&range=7&q=pending",
  );
});
