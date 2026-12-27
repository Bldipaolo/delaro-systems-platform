import test from "node:test";
import assert from "node:assert/strict";
import {
  latestVersions,
  receiptFor,
  canRespond,
} from "../lib/governance/policies.ts";
import {
  validObject,
  matchesFile,
  resultOfScan,
} from "../lib/governance/scan.mjs";

const doc = {
  id: "new",
  kind: "terms",
  audience: "individual",
  signer_id: null,
};
const orgDoc = {
  id: "contract",
  kind: "msa",
  audience: "company",
  signer_id: "designated",
};
test("new terms require a distinct personal receipt and reference material has no action", () => {
  const older = { ...doc, id: "old" };
  assert.equal(latestVersions([doc, orgDoc, older]).get("terms"), doc.id);
  assert.equal(
    receiptFor(
      doc,
      [
        { membership_id: "me", document_id: "old" },
        { membership_id: "them", document_id: "new" },
      ],
      "me",
    ),
    undefined,
  );
  assert.equal(canRespond(doc, "me", "read_only"), true);
  assert.equal(
    canRespond({ ...doc, audience: "reference" }, "me", "client_admin"),
    false,
  );
});
test("company assent is reserved for the designated administrator", () => {
  assert.equal(canRespond(orgDoc, "other", "client_admin"), false);
  for (const role of [
    "delaro_admin",
    "client_user",
    "delaro_consultant",
    "read_only",
  ])
    assert.equal(canRespond(orgDoc, "designated", role), false);
  assert.equal(canRespond(orgDoc, "designated", "client_admin"), true);
  assert.ok(
    receiptFor(
      orgDoc,
      [{ membership_id: "designated", document_id: "contract" }],
      "other",
    ),
  );
});
test("only an unambiguous successful scanner response releases a file", () => {
  assert.equal(resultOfScan(0, "stdin: OK\n", ""), "clean");
  assert.equal(resultOfScan(1, "stdin: flagged FOUND", ""), "blocked");
  for (const args of [
    [null, "", ""],
    [2, "stdin: OK", ""],
    [0, "", ""],
    [0, "stdin: OK", "warning"],
    [0, "stdin: OK\nERROR", ""],
  ])
    assert.equal(resultOfScan(...args), "pending");
});
test("worker refuses unexpected paths, mismatched type and length", () => {
  const file = {
    storage_path: "a/00000000-0000-4000-8000-000000000001.pdf",
    organization_id: "a",
    size_bytes: 5,
    mime_type: "application/pdf",
  };
  assert.ok(validObject(file));
  assert.ok(!validObject({ ...file, organization_id: "b" }));
  assert.ok(!validObject({ ...file, storage_path: "a/../x" }));
  assert.ok(matchesFile(Buffer.from("%PDF-"), file));
  assert.ok(!matchesFile(Buffer.from("wrong"), file));
  assert.ok(!matchesFile(Buffer.from("%PDF-longer"), file));
});
