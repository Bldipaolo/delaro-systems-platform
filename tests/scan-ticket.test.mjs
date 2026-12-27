import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { issueTicket, verifyTicket } from "../lib/governance/scan-ticket.ts";
import { isUnauthenticatedServerEndpoint } from "../lib/auth/public-routes.ts";

const secret = randomBytes(32).toString("hex");
const file = {
  organization_id: randomUUID(),
  id: randomUUID(),
  updated_at: new Date().toISOString(),
  storage_path: randomUUID() + ".pdf",
  size_bytes: 40,
  mime_type: "application/pdf",
};
const expires = Date.now() + 180000;
const ticket = issueTicket(file, secret, expires);

test("only the exact scan route uses machine authentication", () => {
  assert.equal(isUnauthenticatedServerEndpoint("/api/document-scan"), true);
  assert.equal(
    isUnauthenticatedServerEndpoint("/api/document-scan/documents"),
    false,
  );
});

test("scan receipts are bound to one tenant, file and document revision", () => {
  assert.equal(verifyTicket(file, secret, expires, ticket), true);
  for (const field of Object.keys(file)) {
    assert.equal(
      verifyTicket({ ...file, [field]: randomUUID() }, secret, expires, ticket),
      false,
    );
  }
});

test("scan receipts reject expiry, tampering and wrong server keys", () => {
  assert.equal(verifyTicket(file, secret, expires, ticket, expires), false);
  assert.equal(verifyTicket(file, secret, expires + 1, ticket), false);
  assert.equal(verifyTicket(file, secret, expires, "x".repeat(64)), false);
  assert.equal(verifyTicket(file, randomUUID(), expires, ticket), false);
});
