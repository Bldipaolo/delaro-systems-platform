import { test } from "node:test";
import assert from "node:assert/strict";
import { engagementStages } from "../lib/operating/engagement.ts";
import config from "../next.config.mjs";

test("staff can still record the nine internal stages", () => {
  assert.deepEqual([...engagementStages], [
    "onboarding", "map", "diagnose", "quantify", "prioritize",
    "architect", "implement", "measure", "improve",
  ]);
});

test("old portal onboarding bookmarks open Overview", async () => {
  const redirects = await config.redirects();
  assert.equal(redirects.find(r => r.source === "/onboarding")?.destination, "/overview");
});

test("the request filter excludes closed, answered and unassigned requests", async () => {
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
