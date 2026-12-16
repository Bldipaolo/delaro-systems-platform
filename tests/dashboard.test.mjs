import test from "node:test";
import assert from "node:assert/strict";
import {
  previousWindow,
  periodUsage,
  groupOf,
  byMonth,
  periodDays,
  rollup,
  timeLabel,
} from "../lib/operating/dashboard.ts";
import { executionWindow, valueLabel } from "../lib/operating/analytics.ts";
const flow = {
  id: "one",
  name: "A",
  reported: null,
  state: "configured",
  issues: 0,
  days: [null, "2026-01-24", "2026-01-25", "2026-01-31", "2026-02-01"].map((day) => ({
    day,
    runs: 3,
    ok: 1,
    failed: 1,
  })),
};
const workspace = {
  month: "2026-03-01",
  issues: 0,
  flows: [flow],
  time: [],
  amounts: [null, "2025-12-01", "2026-01-01"].map((month) => ({
    month,
    currency: "USD",
    category: "labor_savings",
    workflow: "one",
    amount: 4,
    hours: 1,
  })),
};
test("Dashboard periods exclude undated buckets and future events, compare only retained UTC days", () => {
  const counts = periodUsage([flow], 7, "2026-01-31");
  assert.equal(counts.runs, 6);
  assert.equal(counts.reliability, 50);
  assert.equal(counts.prior.runs, 3);
  assert.equal(periodUsage([flow], 90, "2026-01-31").prior, null);
  assert.equal(periodDays("365"), 30);
  assert.equal(executionWindow([], 90, "2026-01-31", true).points.length, 90);
});
test("Configured workflows are not healthy; degraded workflows need attention", () => {
  assert.equal(groupOf(flow), "Monitoring");
  assert.equal(groupOf({ ...flow, state: "degraded" }), "Issues");
});
test("Impact ranges exclude opening balances, preserve different time and currency semantics", () => {
  assert.equal(byMonth(workspace, 3).amounts.length, 1);
  assert.equal(byMonth(workspace, 0).amounts.length, 3);
  const all = rollup([workspace, { ...workspace, amounts: [{ ...workspace.amounts[0], currency: "CAD" }] }]);
  assert.match(valueLabel(all.amounts), /currencies/);
  assert.equal(timeLabel(all).value, "2 measures");
  assert.equal(timeLabel(rollup([])).value, "Pending");
});

test("Previous series requires complete comparable closed periods and resets the opening balance", () => {
  const months = ["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01"];
  const points = months.map((month) => ({ month, value: 5, cumulative: 200 }));
  assert.deepEqual(
    previousWindow(months.slice(3), points, 3, "2026-07-01").map((r) => r.cumulative),
    [5, 10, 15],
  );
  assert.deepEqual(previousWindow(months.slice(3), points.slice(1), 3, "2026-07-01"), []);
  assert.deepEqual(previousWindow(months.slice(3), points, 3, "2026-06-01"), []);
});
