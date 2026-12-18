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
