import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";

export const maxMetricObservationBytes = 16 * 1024;

const baseObservationSchema = z.object({
  eventId: z.string().trim().min(1).max(180),
  value: z.number().finite(),
  unit: z.string().trim().min(1).max(40),
  measuredAt: z.string().datetime({ offset: true }),
  periodStart: z.string().date().nullable().optional(),
  periodEnd: z.string().date().nullable().optional(),
  sampleSize: z.number().int().positive().max(1_000_000_000).nullable().optional(),
  aggregation: z.string().trim().max(160).nullable().optional(),
  sourceReference: z.string().trim().max(500).nullable().optional(),
  source: z.enum(["n8n_metric_reporter", "api_metric_reporter"]),
}).strict();

const genericObservationSchema = baseObservationSchema.extend({
  measurementKind: z.undefined().optional(),
});

const businessDurationObservationSchema = baseObservationSchema.extend({
  measurementKind: z.literal("business_processing_duration"),
  executionId: z.string().trim().min(1).max(180),
  processingStartedAt: z.string().datetime({ offset: true }),
  processingCompletedAt: z.string().datetime({ offset: true }),
  durationBasis: z.string().trim().min(1).max(180),
  workflowVersion: z.string().trim().min(1).max(120),
  sampleClassification: z.enum(["representative", "controlled_internal"]),
});

export const metricObservationSchema = z.union([genericObservationSchema, businessDurationObservationSchema]).superRefine((observation, context) => {
  if (observation.periodStart && observation.periodEnd && observation.periodEnd < observation.periodStart) {
    context.addIssue({ code: "custom", path: ["periodEnd"], message: "Period end cannot precede period start." });
  }
  if (observation.measurementKind !== "business_processing_duration") return;
  const started = Date.parse(observation.processingStartedAt);
  const completed = Date.parse(observation.processingCompletedAt);
  const seconds = (completed - started) / 1_000;
  if (completed < started) context.addIssue({ code: "custom", path: ["processingCompletedAt"], message: "Completion cannot precede processing start." });
  if (seconds <= 0 || seconds > 21_600) context.addIssue({ code: "custom", path: ["value"], message: "Processing duration must be greater than zero and no more than six hours." });
  if (observation.unit !== "seconds") context.addIssue({ code: "custom", path: ["unit"], message: "Business processing duration is stored in seconds." });
  if (observation.sampleSize !== 1) context.addIssue({ code: "custom", path: ["sampleSize"], message: "Each workflow report represents one completed execution." });
  if (observation.aggregation !== "individual completed processing duration") context.addIssue({ code: "custom", path: ["aggregation"], message: "Business duration aggregation is fixed." });
  if (observation.source !== "n8n_metric_reporter") context.addIssue({ code: "custom", path: ["source"], message: "This measurement must come from the n8n reporter." });
  if (observation.eventId !== `${observation.executionId}-email-processing-duration`) context.addIssue({ code: "custom", path: ["eventId"], message: "The event ID must be scoped to the workflow execution and metric." });
  if (Math.abs(observation.value - seconds) > Math.max(0.25, seconds * 0.001)) context.addIssue({ code: "custom", path: ["value"], message: "Reported duration does not match the supplied boundaries." });
  if (Math.abs(Date.parse(observation.measuredAt) - completed) > 5_000) context.addIssue({ code: "custom", path: ["measuredAt"], message: "Measured time must match the completion boundary." });
});

export type MetricObservationInput = z.infer<typeof metricObservationSchema>;

export function observationClassification(observation: MetricObservationInput) {
  if (observation.measurementKind === "business_processing_duration") return observation.sampleClassification;
  if (observation.aggregation === "synthetic connectivity check"
    && observation.sourceReference === "Test Email Agent Stage 4A connectivity check") return "synthetic_connectivity" as const;
  return "unclassified" as const;
}

export function metricSha256(value: string) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function parseMetricIntegrationToken(authorization: string | null) {
  const match = authorization?.match(/^Bearer delaro_metric_([0-9a-f-]{36})\.([A-Za-z0-9_-]{32,128})$/i);
  if (!match) return null;
  return { credentialId: match[1].toLowerCase(), secretHash: metricSha256(match[2]) };
}

export function createMetricIntegrationToken() {
  const credentialId = randomUUID();
  const secret = randomBytes(32).toString("base64url");
  return {
    credentialId,
    secretHash: metricSha256(secret),
    tokenHint: secret.slice(-8),
    token: `delaro_metric_${credentialId}.${secret}`,
  };
}
