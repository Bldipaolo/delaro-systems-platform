import test from "node:test";
import assert from "node:assert/strict";
import { createMetricIntegrationToken, maxMetricObservationBytes, metricObservationEventId, metricObservationSchema, observationClassification, parseMetricIntegrationToken } from "../lib/measurement/ingestion.ts";
import { calculateImprovement } from "../lib/measurement/calculations.ts";
import { summarizeBaseline } from "../lib/measurement/baseline.ts";
import { baselineEvidenceState, isObservationEligible } from "../lib/measurement/policy.ts";

test("metric reporting credentials are scoped opaque tokens", () => {
  const generated = createMetricIntegrationToken();
  const parsed = parseMetricIntegrationToken(`Bearer ${generated.token}`);
  assert.equal(parsed?.credentialId, generated.credentialId);
  assert.equal(parsed?.secretHash, generated.secretHash);
  assert.equal(generated.token.includes(generated.secretHash), false);
  assert.equal(parseMetricIntegrationToken("Bearer delaro_n8n_wrong"), null);
});

test("metric protocol accepts bounded observations and rejects ambiguous records", () => {
  const valid = { eventId: "execution-42-duration", value: 3.8, unit: "minutes", measuredAt: "2026-11-25T12:00:00Z", periodStart: "2026-11-01", periodEnd: "2026-11-25", sampleSize: 1, aggregation: "single execution", sourceReference: "n8n execution 42", source: "n8n_metric_reporter" };
  assert.equal(metricObservationSchema.safeParse(valid).success, true);
  assert.equal(metricObservationSchema.safeParse({ ...valid, value: "3.8" }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...valid, periodEnd: "2026-10-31" }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...valid, customerEmail: "not accepted" }).success, false);
  assert.equal(maxMetricObservationBytes, 16 * 1024);
});

test("business duration observations require matching UTC boundaries and execution identity", () => {
  const valid = {
    eventId: "438-email-processing-duration", executionId: "438",
    measurementKind: "business_processing_duration", value: 12.5, unit: "seconds",
    measuredAt: "2026-12-06T15:00:12.500Z", processingStartedAt: "2026-12-06T15:00:00.000Z",
    processingCompletedAt: "2026-12-06T15:00:12.500Z", durationBasis: "n8n_trigger_to_gmail_draft_audit_complete",
    workflowVersion: "stage-5-production-hardening-2026-12-06", sampleClassification: "representative",
    sampleSize: 1, aggregation: "individual completed processing duration",
    sourceReference: "n8n execution 438", source: "n8n_metric_reporter",
  };
  const parsed = metricObservationSchema.safeParse(valid);
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(observationClassification(parsed.data), "representative");
  assert.equal(metricObservationSchema.safeParse({ ...valid, processingCompletedAt: "2026-12-06T14:59:59.000Z" }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...valid, value: 1 }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...valid, unit: "minutes" }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...valid, eventId: "wrong" }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...valid, processingCompletedAt: "2026-12-06T22:00:00.000Z", measuredAt: "2026-12-06T22:00:00.000Z", value: 25_200 }).success, false);
});

test("synthetic connectivity checks remain explicitly excluded", () => {
  const synthetic = metricObservationSchema.parse({
    eventId: "legacy-connectivity", value: 1, unit: "seconds", measuredAt: "2026-11-25T12:00:00Z",
    sampleSize: 1, aggregation: "synthetic connectivity check",
    sourceReference: "Test Email Agent Stage 4A connectivity check", source: "n8n_metric_reporter",
  });
  assert.equal(observationClassification(synthetic), "synthetic_connectivity");
});

test("versioned workflow measurements use generic deterministic event identity", () => {
  const duration = {
    eventId: metricObservationEventId("execution-2153", "processing-duration"), executionId: "execution-2153",
    measurementSpecKey: "processing-duration", measurementDefinitionVersion: 2, measurementKind: "duration",
    value: 1.5, unit: "minutes", measuredAt: "2026-12-06T15:01:30.000Z",
    processingStartedAt: "2026-12-06T15:00:00.000Z", processingCompletedAt: "2026-12-06T15:01:30.000Z",
    durationBasis: "accepted_to_completed", workflowVersion: "workflow-v7", sampleClassification: "representative",
    sampleSize: 1, aggregation: "individual completed execution", sourceReference: "n8n execution execution-2153", source: "n8n_metric_reporter",
  };
  assert.equal(metricObservationSchema.safeParse(duration).success, true);
  assert.equal(metricObservationSchema.safeParse({ ...duration, eventId: "email-specific-suffix" }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...duration, value: 90 }).success, false);
  assert.equal(metricObservationSchema.safeParse({ ...duration, measurementKind: "count" }).success, false);
});

test("one workflow execution can emit distinct metric-scoped events", () => {
  const duration = metricObservationEventId("execution-42", "processing-duration");
  const touches = metricObservationEventId("execution-42", "manual-touch-count");
  assert.notEqual(duration, touches);
  assert.equal(new Set([duration, touches]).size, 2);
});

test("strict and legacy eligibility remain deliberately different", () => {
  assert.equal(isObservationEligible({ policy: "legacy_compatible", classification: "unclassified" }), true);
  assert.equal(isObservationEligible({ policy: "strict_production", classification: "unclassified" }), false);
  assert.equal(isObservationEligible({ policy: "strict_production", classification: "representative", provenanceValidated: true, specificationMatches: true, definitionVersionMatches: true }), true);
  assert.equal(isObservationEligible({ policy: "strict_production", classification: "representative", provenanceValidated: false, specificationMatches: true, definitionVersionMatches: true }), false);
  assert.equal(isObservationEligible({ policy: "strict_production", classification: "controlled_internal", provenanceValidated: true, specificationMatches: true, definitionVersionMatches: true }), false);
});

test("baseline policy rejects one sample and uses metric-specific sufficiency", () => {
  assert.equal(baselineEvidenceState(1, 5), "insufficient_representative_evidence");
  assert.equal(baselineEvidenceState(5, 5), "candidate_available");
  assert.throws(() => baselineEvidenceState(1, 1), /at least two/);
});

test("baseline summary uses robust statistics and ignores non-finite values", () => {
  const summary = summarizeBaseline([1, 2, 3, 4, 100, Number.NaN]);
  assert.equal(summary?.count, 5);
  assert.equal(summary?.minimum, 1);
  assert.equal(summary?.maximum, 100);
  assert.equal(summary?.median, 3);
  assert.equal(summary?.p75, 4);
  assert.ok(Math.abs((summary?.p90 ?? 0) - 61.6) < 1e-9);
  assert.equal(summary?.iqr, 2);
  assert.equal(summary?.mad, 1);
  assert.equal(summarizeBaseline([]), null);
});

test("improvement calculation respects metric direction and zero baselines", () => {
  assert.deepEqual(calculateImprovement(10, 8, "decrease"), { absolute: 2, percentage: 0.2, favorable: true });
  assert.deepEqual(calculateImprovement(10, 12, "increase"), { absolute: 2, percentage: 0.2, favorable: true });
  assert.deepEqual(calculateImprovement(0, 2, "increase"), { absolute: 2, percentage: null, favorable: true });
  assert.equal(calculateImprovement(10, 11, "decrease").favorable, false);
});

test("n8n metric template is importable and contains no credential", async () => {
  const { readFile } = await import("node:fs/promises");
  const template = JSON.parse(await readFile(new URL("../public/integrations/n8n/delaro-metric-reporter.json", import.meta.url), "utf8"));
  assert.equal(template.nodes.some((node) => node.name === "Report Metric to Delaro"), true);
  assert.match(JSON.stringify(template), /n8n_metric_reporter/);
  assert.doesNotMatch(JSON.stringify(template), /delaro_metric_[0-9a-f-]{36}\./i);
});
