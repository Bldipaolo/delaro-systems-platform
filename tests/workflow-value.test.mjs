import test from "node:test";
import assert from "node:assert/strict";
import { clientPeriodValue, dashboardValue, estimateDisplay } from "../lib/operating/workflow-value.ts";

const rule = { kind: "minutes", unit: "email draft", count: 50, low: 5, high: 10, days: [{day:"2026-12-16",units:50,failed:2}] };
const data = { flows: [{ id: "one", estimate: rule }], time: [], amounts: [] };

test("estimated manual drafting time preserves the range across all runs including failures", () => {
  assert.deepEqual(estimateDisplay(rule), {
    value: "250–500 min",
    note: "Estimated manual time · to date",
    calculation: "5–10 min per run × 50 runs",
  });
  assert.equal(dashboardValue(data).value, "250–500 min");
});
test("zero recorded runs and missing rates have different states", () => {
  const flow = { estimate: { ...rule, count: 0, days: [] } };
  assert.equal(dashboardValue({ ...data, flows: [flow] }).value, "0 min");
  assert.equal(dashboardValue({ ...data, flows: [{ days: [{ runs: 100 }] }] }).value, "Pending");
});
test("a fixed USD rate uses cents and run volume", () => {
  const fixed = { ...rule, kind: "usd", low: 1.21, high: 1.21, count: 3 };
  assert.equal(estimateDisplay(fixed).value, "$3.63");
  assert.match(estimateDisplay(fixed).calculation, /3 runs/);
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
    { day: "2026-11-30", units: 1, failed: 0 },
    { day: "2026-12-02", units: 2, failed: 1 },
  ],
};

test("daily and cumulative bounds follow execution days without inventing units in gaps", () => {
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

test("a new run updates the same rule without any new realization or manual entry", () => {
  const days = [...history.days, { day: "2026-12-03", units: 1, failed: 0 }];
  const next = valueWindow({ ...history, days }, "2026-12-01", "2026-12-03");
  assert.equal(next.count, 3);
  assert.equal(estimateDisplay(next).value, "15–30 min");
  assert.equal(valueWindow(history, "2026-12-01").count, 2);
  assert.equal(valueWindow(history, "2026-12-03").count, 0);
  assert.equal(history.count, 3);
});

test("month filters scope runs, failures and value together", () => {
  const source = { ...data, month: "2026-12-01", flows: [{ estimate: history }] };
  const december = byMonth(source, 1).flows[0].estimate;
  assert.equal(december.count, 2);
  assert.equal(december.days[0].failed, 1);
  assert.equal(estimateDisplay(december).value, "10–20 min");
  assert.deepEqual(valueTimeline({ ...history, days: [] }), []);
  assert.equal(valueTimeline(byMonth(source, 2).flows[0].estimate).at(-1).cumulative, 3);
});

test("a failed run counts once, even when its status changes", () => {
  for (const failed of [1, 0]) {
    const single = valueWindow({ ...rule, days: [{ day: "2026-12-18", units: 1, failed }] });
    assert.equal(estimateDisplay(single).calculation, "5–10 min per run × 1 run");
    assert.equal(valueTimeline(single)[0].cumulative, 1);
  }
});

test("long histories group by calendar month and preserve count and currency precision", () => {
  const long = {
    ...rule,
    kind: "usd",
    low: 1.21,
    high: 2.33,
    days: [
      { day: "2026-01-02", units: 1, failed: 0 },
      { day: "2026-01-23", units: 3, failed: 0 },
      { day: "2026-05-01", units: 1, failed: 0 },
    ],
  };
  const rows = valueTimeline(long);
  assert.deepEqual(
    rows.map((r) => r.units),
    [4, 0, 0, 0, 1],
  );
  assert.equal(estimateRange(long, rows.at(-1).cumulative), "$6.05–$11.65");
});

const mail = { id: "mail", estimate: { ...rule, high: 5 } };
const dispatch = { id: "dispatch", estimate: {
  ...rule, high: 5, unit: "dispatch readiness check", count: 15,
  days: [{ day: "2026-12-17", units: 15, failed: 2 }],
} };
const selected = (flows, from = "2026-12-16", to = "2026-12-17") =>
  clientPeriodValue({ ...data, flows }, from, to, "Selected days");

test("client value combines fixed minutes once per workflow and includes failed runs", () => {
  assert.deepEqual(selected([mail, dispatch, mail]), {
    value: "5h 25m", note: "Estimated gross manual time · 65 runs",
  });
  assert.equal(selected([mail]).value, "4h 10m");
  assert.equal(selected([dispatch]).value, "1h 15m");
  assert.equal(selected([mail, dispatch], "2026-12-17").value, "1h 15m");
  assert.equal(selected([mail, dispatch], "2026-12-15", "2026-12-15").value, "0 min");
  assert.equal(selected([{id:"missing"}]).value, "Pending");
});

test("client value uses each rate and keeps mixed estimates and verified amounts separate", () => {
  const other = { ...dispatch, estimate: { ...dispatch.estimate, low: 4, high: 4 } };
  assert.equal(selected([mail, other]).value, "5h 10m");
  assert.equal(selected([mail, { ...other, estimate: { ...other.estimate, kind: "usd" } }]).value, "2 estimates");
  assert.equal(selected([dispatch, data.flows[0]]).value, "2 estimates");
  const actual = { ...data, flows: [mail, dispatch], amounts: [{ amount: 123, currency: "USD" }] };
  assert.deepEqual(clientPeriodValue(actual, "2026-12-16", "2026-12-17", "2 days"), dashboardValue(actual));
});
