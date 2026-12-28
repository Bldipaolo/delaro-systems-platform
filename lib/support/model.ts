import { z } from "zod";

export const categories = {
  problem: "Report a problem",
  change: "Request a change",
  question: "Ask a question",
};
export const labels = {
  problem: "Problem",
  change: "Change request",
  question: "Question",
};
export const states = {
  open: "With Delaro",
  answered: "Delaro replied",
  resolved: "Resolved",
};
export const pageSize = 25;
export function pageNumber(input?: string) {
  return input && /^[1-9]\d{0,5}$/.test(input) ? Number(input) : 1;
}
const message = z.string().trim().min(1).max(3000);
export const submission = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("create"),
    message,
    subject: z.string().trim().min(1).max(120),
    category: z.enum(["problem", "change", "question"]),
    workflow: z.union([z.uuid(), z.literal("")]),
    nonce: z.uuid(),
  }),
  z.object({
    operation: z.enum(["reply", "resolve", "followup"]),
    message,
    ticket: z.uuid(),
    revision: z.coerce.number().int().positive(),
  }),
]);
export const receipt = z.object({
  kind: z.enum(["support", "incident"]),
  item_id: z.uuid(),
  version: z.string().min(1).max(64),
});
export type Receipt = z.infer<typeof receipt>;
export function destination(n: Receipt) {
  return n.kind === "support"
    ? "/help?thread=" + n.item_id
    : "/incidents/" + n.item_id;
}
export function statusLabel(status: keyof typeof states, internal: boolean) {
  if (!internal || status === "resolved") return states[status];
  return status === "open" ? "Needs reply" : "Replied";
}
export function noticeLabel(kind: Receipt["kind"], status: string) {
  if (kind === "support")
    return status === "resolved" ? "Request resolved" : "Delaro replied";
  return "Issue · " + status;
}
