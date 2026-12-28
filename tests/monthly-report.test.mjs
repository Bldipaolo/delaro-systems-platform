import { test } from "node:test";
import assert from "node:assert/strict";
import { monthlyReport, reportPeriod } from "../lib/reports/monthly.ts";
import { reportPdf } from "../lib/reports/pdf.ts";

const period = reportPeriod(undefined, "2028-03-07");
const day = (day, runs, ok = 0, failed = 0) => ({ day, runs, ok, failed });
const flow = (id, days, kind = "minutes", low = 5, high = low) => ({
  id,
  name: "Example " + id,
  days,
  estimate: { kind, low, high, count: 9999, days: [] },
});
function report({ flows = [], amounts = [], issues = [], deliveries = [] } = {}, selected = period) {
  return monthlyReport(
    {
      organization: "Example workspace",
      demo: true,
      analytics: { flows, amounts, time: [], issues: 0 },
      issues,
      deliveries,
    },
    selected,
    "2028-03-07T10:10:00Z",
  );
}

test("default period is the previous UTC calendar month, including leap days", () => {
  assert.equal(period.month, "2028-02");
  assert.equal(period.end, "2028-02-29");
  assert.equal(period.until, "2028-03-01");
  assert.equal(reportPeriod(undefined, "2028-01-01").month, "2027-12");
  assert.equal(period.months.length, 12);
  for (const invalid of ["2027-03", "2028-04", "2028-02-10", "2028-2", "garbage", ["2028-02"]])
    assert.equal(reportPeriod(invalid, "2028-03-07"), null);
});

test("reports use dated runs, weighted success, all runs for estimates and no undated carry", () => {
  const r = report({
    flows: [
      flow("a", [
        day("2028-02-01", 10, 6, 3),
        day("2028-02-29", 1, 1),
        day(null, 720),
        day("2028-03-01", 72),
      ]),
      flow("b", [day("2028-02-29", 2, 2)], "minutes", 2.5),
      flow("c", [day("2028-02-03", 2, 1, 1)], "usd", 90),
      { id: "d", name: "Unpriced", days: [day("2028-02-27", 1, 1)] },
      flow("other", [day("2028-01-31", 30)]),
    ],
  });
  assert.equal(r.daily.length, 29);
  assert.equal(r.daily.at(-1).runs, 3);
  assert.equal(r.rows.length, 4);
  assert.deepEqual([r.total.runs, r.total.ok, r.total.failed, r.success], [16, 11, 4, "73.33%"]);
  assert.equal(r.covered, 13);
  assert.equal(r.time, "1 h");
  assert.equal(r.rows.find((f) => f.id === "c").estimate, "$180.00");
  assert.deepEqual(r.values, []);
  assert.match(r.recommendations.join(" "), /Example a/);
});

test("month to date excludes future runs and keeps ranges and unknown outcomes honest", () => {
  const r = report(
    { flows: [flow("a", [day("2028-03-07", 2), day("2028-03-08", 20)], "minutes", 5, 10)] },
    reportPeriod("2028-03", "2028-03-07"),
  );
  assert.ok(r.period.partial);
  assert.equal(r.total.runs, 2);
  assert.equal(r.success, "—");
  assert.equal(r.time, "10–20 min");
  assert.equal(r.daily.length, 7);
});

test("verified projection stays separate by month, category and currency, including verified zero", () => {
  const amount = (amount, currency = "USD", category = "labor_savings", month = "2028-02-01") => ({
    currency,
    category,
    amount,
    month,
  });
  const r = report({
    amounts: [
      amount(2),
      amount(3),
      amount(0, "CAD"),
      amount(9, "USD", "error_reduction"),
      amount(99, "USD", "labor_savings", null),
      amount(98, "USD", "labor_savings", "2028-01-01"),
    ],
  });
  assert.equal(r.values.length, 3);
  assert.deepEqual(
    r.values.map((x) => x.value.replace(/\s/g, " ")),
    ["USD 9.00", "CAD 0.00", "USD 5.00"],
  );
  assert.equal(r.time, "Pending");
});

test("issues and actual deployments use their own dates and never disclose later resolutions", () => {
  const r = report({
    issues: [
      { title: "Earlier", started: "2028-01-22", resolved: "2028-02-02" },
      { title: "Shared issue", started: "2028-02-29", resolved: "2028-03-01" },
      { title: "Same month", started: "2028-02-10", resolved: "2028-02-11" },
    ],
    deliveries: [
      { name: "A", date: "2028-02-02" },
      { name: "B", date: "2028-03-01" },
    ],
  });
  assert.equal(r.opened, 2);
  assert.equal(r.resolved, 2);
  assert.equal(r.issues.length, 3);
  assert.equal(r.issues[1].detail, "Opened 2028-02-29");
  assert.equal(r.deliveries.length, 1);
});

test("empty workspace has no invented success rate or dollar amount", () => {
  const r = report();
  assert.equal(r.hasActivity, false);
  assert.equal(r.success, "—");
  assert.equal(r.time, "Pending");
  assert.deepEqual(r.values, []);
});

test("branded PDF renders empty and multipage reports without a browser service", async () => {
  for (const size of [0, 60]) {
    const r = report({
      flows: Array.from({ length: size }, (_, i) =>
        flow("Long workflow name — " + i, [day("2028-02-21", 2, 1, 1)]),
      ),
    });
    const bytes = await reportPdf(r);
    assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
    const count = bytes.toString("latin1").match(/\/Type \/Page\b/g)?.length;
    assert.ok(size === 0 ? count === 1 : count > 1);
  }
});
