import test from "node:test";
import assert from "node:assert/strict";
import { dashboardValue, estimateDisplay } from "../lib/operating/workflow-value.ts";

const rule = { kind: "minutes", unit: "email draft", count: 16, low: 5, high: 10, automatic: true };
const data = { flows: [{ id: "one", estimate: rule }], time: [], amounts: [] };

test("estimated manual drafting time preserves the range and qualifying volume", () => {
  assert.deepEqual(estimateDisplay(rule), {
    value: "80–160 min",
    note: "Estimated manual time · to date",
    calculation: "5–10 min per email draft × 16 qualifying runs",
  });
  assert.equal(dashboardValue(data).value, "80–160 min");
});
test("unknown quantity never substitutes successful executions or fabricates zero", () => {
  const flow = { estimate: { ...rule, count: null }, days: [{ runs: 100, ok: 99 }] };
  assert.equal(dashboardValue({ ...data, flows: [flow] }).value, "5–10 min per email draft");
  assert.equal(dashboardValue({ ...data, flows: [] }).value, "Pending");
});
test("a fixed USD rate uses cents and manually confirmed volume", () => {
  const fixed = { ...rule, kind: "usd", low: 1.21, high: 1.21, count: 3, automatic: false };
  assert.equal(estimateDisplay(fixed).value, "$3.63");
  assert.match(estimateDisplay(fixed).calculation, /3 units/);
  assert.equal(estimateDisplay({ ...fixed, high: 4.52 }).value, "$3.63–$13.56");
});
test("overlapping estimates, money and time never sum into realized results", () => {
  for (const kind of ["minutes", "usd"]) {
    const flows = [...data.flows, { id: "two", estimate: { ...rule, kind } }];
    assert.equal(dashboardValue({ ...data, flows }).value, "2 estimates");
    const actual = dashboardValue({
      ...data,
      flows,
      amounts: [{ amount: 375, category: "labor", currency: "USD" }],
    });
    assert.match(actual.value, /375/);
    assert.match(actual.note, /Verified/);
  }
});

import { valueWindow, valueTimeline, estimateRange } from "../lib/operating/workflow-value.ts";
import { byMonth, timeLabel } from "../lib/operating/dashboard.ts";
const history = {
  ...rule,
  count: 3,
  days: [
    { day: "2026-11-30", units: 1 },
    { day: "2026-12-02", units: 2 },
  ],
};

test("daily and cumulative bounds follow qualifying days without inventing units in gaps", () => {
  const rows = valueTimeline(history);
  assert.deepEqual(
    rows.map((r) => r.units),
    [1, 0, 2],
  );
  assert.deepEqual(
    rows.map((r) => r.cumulative),
    [1, 1, 3],
  );
  assert.equal(estimateRange(history, rows[2].cumulative), "15–30 min");
  assert.equal(estimateRange(history, rows[2].units), "10–20 min");
  assert.equal(timeLabel(data).value, "5–10 min");
});

test("additional evidence updates the same rule without any new realization or manual entry", () => {
  const days = [...history.days, { day: "2026-12-03", units: 1 }];
  const next = valueWindow({ ...history, days }, "2026-12-01", "2026-12-03");
  assert.equal(next.count, 3);
  assert.equal(estimateDisplay(next).value, "15–30 min");
  assert.equal(valueWindow(history, "2026-12-01").count, 2);
  assert.equal(valueWindow(history, "2026-12-03").count, null);
  assert.equal(history.count, 3);
});

test("month filters limit automatic evidence while preserving manual rates without invented history", () => {
  const manual = { ...history, automatic: false };
  const source = { ...data, month: "2026-12-01", flows: [{ estimate: history }, { estimate: manual }] };
  const w = byMonth(source, 1);
  assert.equal(w.flows[0].estimate.count, 2);
  assert.equal(w.flows[1].estimate.count, 3);
  assert.deepEqual(valueTimeline(manual), []);
  assert.deepEqual(valueTimeline({ ...history, days: [] }), []);
  assert.equal(valueTimeline(byMonth(source, 2).flows[0].estimate).at(-1).cumulative, 3);
});

test("long histories group by calendar month and preserve count and currency precision", () => {
  const long = {
    ...rule,
    kind: "usd",
    low: 1.21,
    high: 2.33,
    days: [
      { day: "2026-01-02", units: 1 },
      { day: "2026-01-23", units: 3 },
      { day: "2026-05-01", units: 1 },
    ],
  };
  const rows = valueTimeline(long);
  assert.deepEqual(
    rows.map((r) => r.units),
    [4, 0, 0, 0, 1],
  );
  assert.equal(estimateRange(long, rows.at(-1).cumulative), "$6.05–$11.65");
});
