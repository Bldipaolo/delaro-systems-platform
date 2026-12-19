import test from "node:test";
import assert from "node:assert/strict";
import { internalSelection, internalPeriodValue } from "../lib/operating/internal-selection.ts";
import { periodUsage } from "../lib/operating/dashboard.ts";

const day = "2026-12-18";
const flow = (id, units) => ({
  id,
  name: "Intake",
  issues: 1,
  days: [{ day, runs: units, ok: units - 1, failed: 1 }],
  estimate: {
    kind: "minutes",
    low: 5,
    high: 5,
    count: units + 1,
    days: [
      { day: "2026-12-02", units: 1, failed: 0 },
      { day, units, failed: 1 },
    ],
  },
});
const client = (id, flows) => ({
  id,
  name: id,
  analytics: { flows, time: [], amounts: [], issues: 10, month: "2026-12-01" },
});
const a = client("One", [flow("x", 4), flow("y", 6)]);
const b = client("Two", [flow("z", 7)]);

test("Internal selections resolve only authorized workflow IDs within the chosen client", () => {
  const clients = [a, b];
  assert.deepEqual(internalSelection(clients, "One", ["x,z", "x"]).ids, ["x"]);
  assert.deepEqual(internalSelection(clients, "Other").selected, []);
  for (const query of ["none", "", "z", "unknown"]) {
    const selection = internalSelection(clients, "One", query);
    assert.equal(selection.param, "none");
    assert.deepEqual(selection.selected, []);
  }
  assert.equal(internalSelection(clients, undefined, "z").selected[0].id, "Two");
  assert.deepEqual(
    internalSelection(clients).options.map((o) => o.name),
    ["One · Intake", "One · Intake", "Two · Intake"],
  );
});

test("Explicit filters keep shared financial records out across period changes", () => {
  const rows = [{ workflow: "x" }, { workflow: "y" }, { workflow: null }];
  const org = { ...a, analytics: { ...a.analytics, time: rows.slice(0, 2), amounts: rows } };
  const selection = internalSelection([org], "One", "y");
  const data = selection.selected[0].analytics;
  assert.deepEqual(data.amounts, [rows[1]]);
  assert.deepEqual(data.time, [rows[1]]);
  assert.equal(data.issues, 1);
  assert.equal(periodUsage(data.flows, 7, day).runs, 6);
  const all = internalSelection([org], "One", "x,y");
  assert.equal(all.param, "x,y");
  assert.equal(all.selected[0].analytics.amounts.length, 2);
  assert.equal(internalSelection([org]).selected[0].analytics.amounts.length, 3);
});

test("Published rates count all runs in the period, without pooling clients or including drafts", () => {
  const selected = internalSelection([a, b], "One", "x").selected;
  assert.equal(internalPeriodValue(selected, "2026-12-12", day, 7).value, "20 min");
  assert.equal(internalPeriodValue(selected, "2026-11-19", day, 30).value, "25 min");
  assert.equal(internalPeriodValue([a], "2026-12-12", day, 7).value, "50 min");
  assert.equal(internalPeriodValue([a, b], "2026-12-12", day, 7).value, "2 clients");
  const draft = client("draft", [{ ...flow("draft", 100), estimate: undefined, hasValueDraft: true }]);
  assert.equal(internalPeriodValue([draft], "2026-12-12", day, 7).value, "Pending");
});
