import { test } from "node:test";
import assert from "node:assert/strict";
import {
  engagementStages,
  engagementIndex,
  engagementGuidance,
  plan,
  showEngagement,
} from "../lib/operating/engagement.ts";

const empty = { flows: [], amounts: [], time: [], issues: 0 };
test("nine internal stages translate to three client steps with relevant guidance", () => {
  assert.deepEqual(
    engagementStages.map(engagementIndex),
    [0, 0, 1, 1, 1, 1, 2, 2, 2],
  );
  assert.equal(engagementIndex("__proto__"), null);
  assert.equal(engagementIndex("unknown"), null);
  assert.equal(plan.length, 3);
  assert.equal(engagementGuidance("unknown"), null);
  assert.equal(engagementGuidance("onboarding").href, undefined);
  assert.equal(engagementGuidance("map").href, "/operations");
  assert.equal(engagementGuidance("architect").href, "/decisions");
  for (const stage of engagementStages) {
    const step = engagementGuidance(stage);
    assert.ok(
      step.client && step.delaro && plan[engagementIndex(stage)].summary,
    );
    if (!step.href) continue;
    assert.match(
      step.href,
      /^\/(documents|operations|improvements|decisions|impact)$/,
    );
  }
});
test("registration alone leaves the engagement plan as the default", () => {
  assert.ok(showEngagement(empty));
  assert.ok(
    showEngagement({ ...empty, flows: [{ reported: null, days: [] }] }),
  );
  assert.ok(showEngagement(empty, "unknown"));
  assert.equal(showEngagement(empty, "performance"), false);
});
test("preserve performance for historical reports, failures, impact or open issues", () => {
  for (const record of [
    { flows: [{ reported: "2025-01-01", days: [], state: "stale" }] },
    { flows: [{ reported: null, days: [{ runs: 1, failed: 1 }] }] },
    { issues: 1 },
    { amounts: [{ amount: 0 }] },
    { time: [{ hours: 1 }] },
  ]) {
    const data = { ...empty, ...record };
    assert.equal(showEngagement(data), false);
    assert.equal(showEngagement(data, "engagement"), true);
  }
});

test("the engagement queue excludes closed, answered and unassigned requests", async () => {
  const { needsAttention } = await import("../lib/decisions/types.ts");
  const request = {
    assignedToCurrentUser: true,
    status: "open",
    approvalStatus: "pending",
  };
  assert.equal(needsAttention(request), true);
  assert.equal(
    needsAttention({
      ...request,
      status: "in_discussion",
      approvalStatus: null,
    }),
    true,
  );
  for (const change of [
    { assignedToCurrentUser: false },
    { status: "approved" },
    { status: "cancelled" },
    { approvalStatus: "approved" },
  ]) {
    assert.equal(needsAttention({ ...request, ...change }), false);
  }
});
