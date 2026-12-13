import type { WorkspaceAnalytics } from "./analytics";

// Display-only scenario. Dollar amounts use a fictional loaded labor rate of $50/hour.
const months = ["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01"];
const examples = [
  { id: "example-intake", name: "Email intake", hours: [14, 23, 34, 29, 42, 50] },
  { id: "example-invoices", name: "Invoice review", hours: [8, 14, 12, 24, 30, 36] },
  { id: "example-routing", name: "Lead routing", hours: [4, 7, 11, 9, 16, 20] },
];

export const illustrativeImpact: WorkspaceAnalytics = {
  month: months[months.length - 1],
  issues: 0,
  time: [],
  flows: examples.map(({id, name}) => ({
    id, name, purpose: null, state: "configured", reported: null, issues: 0, days: [],
  })),
  amounts: examples.flatMap(example => months.map((month, i) => ({
    workflow: example.id, category: "labor_savings", currency: "USD", month,
    hours: example.hours[i], amount: example.hours[i] * 50,
  }))),
};
