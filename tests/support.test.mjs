import test from "node:test";
import assert from "node:assert/strict";
import {
  submission,
  receipt,
  destination,
  pageNumber,
  statusLabel,
} from "../lib/support/model.ts";
const id = "c6510000-0000-4000-8000-000000000001";
const ticket = {
  operation: "create",
  category: "change",
  nonce: id,
  subject: "  Routing  ",
  message: "Move to sales",
  workflow: "",
};
test("requests trim labels, omit arbitrary organization and status, and allow a shared workflow", () => {
  assert.deepEqual(
    submission.parse({ ...ticket, organization_id: id, status: "resolved" }),
    { ...ticket, subject: "Routing" },
  );
  assert.ok(submission.safeParse({ ...ticket, workflow: id }).success);
  for (const override of [
    { subject: " " },
    { message: " " },
    { category: "urgent" },
    { workflow: "/login" },
    { message: "x".repeat(3001) },
    { subject: "x".repeat(121) },
  ])
    assert.equal(
      submission.safeParse({ ...ticket, ...override }).success,
      false,
    );
});
test("replies require a revision and a message", () => {
  for (const operation of ["reply", "resolve", "followup"]) {
    const data = { operation, ticket: id, revision: "3", message: "Reply" };
    assert.equal(submission.parse(data).revision, 3);
    assert.equal(
      submission.safeParse({ ...data, revision: "0" }).success,
      false,
    );
    assert.equal(submission.safeParse({ ...data, message: "" }).success, false);
  }
  assert.equal(statusLabel("open", true), "Needs reply");
  assert.equal(statusLabel("open", false), "With Delaro");
});
test("notification links have fixed local destinations and valid identifiers", () => {
  const item = { kind: "support", item_id: id, version: "2" };
  assert.equal(
    destination(receipt.parse({ ...item, href: "https://example.invalid" })),
    "/help?thread=" + id,
  );
  assert.equal(
    destination(receipt.parse({ ...item, kind: "incident" })),
    "/incidents/" + id,
  );
  assert.equal(
    receipt.safeParse({ ...item, item_id: "../admin" }).success,
    false,
  );
  assert.equal(receipt.safeParse({ ...item, kind: "admin" }).success, false);
  for (const invalid of ["", "1e2", "-1", "1.1", "1234567"])
    assert.equal(pageNumber(invalid), 1);
});
