import type { WorkspaceAnalytics } from "./analytics.ts";

export const engagementStages = [
  "onboarding",
  "map",
  "diagnose",
  "quantify",
  "prioritize",
  "architect",
  "implement",
  "measure",
  "improve",
] as const;

// The organization stage is a guide to the engagement, never proof of an
// approval, delivery, measured result or completion of a previous step.
export const plan = [
  {
    name: "Discovery and interviews",
    purpose: "Find out where work slows down for your team.",
    delaro:
      "We follow a recent example with the people who handled it, from the first request to the final handoff.",
    client:
      "Bring one example of a delay or a task someone had to repeat. Think about who could walk us through it.",
    href: "/documents",
    link: "Shared files",
  },
  {
    name: "Operational mapping",
    purpose: "See how the work moves between people and systems.",
    delaro:
      "We trace the steps, decisions and handoffs in the process, including the exceptions that take the most effort.",
    client:
      "When the map is shared, check it against an ordinary day. Point out missing steps or work that happens outside the system.",
    href: "/operations",
    link: "View operations",
  },
  {
    name: "Opportunity identification",
    purpose: "Choose which problem is worth solving first.",
    delaro:
      "We look for the cause of repeated delays and compare the time, cost and effort involved in changing the process.",
    client:
      "Check how often the problem occurs and how long it takes your team to handle it today.",
    href: "/improvements",
    link: "View improvements",
  },
  {
    name: "Solution approval",
    purpose: "Agree on what will change and who will make each decision.",
    delaro:
      "We outline the proposed change, alternatives, risks and expected result for your team to review.",
    client:
      "Review the proposal with the people affected. An assigned approver can ask questions, approve or request changes in Decisions.",
    href: "/decisions",
    link: "Review decisions",
  },
  {
    name: "Implementation",
    purpose: "Put the agreed change into practice.",
    delaro:
      "We build and test the change against everyday work and exceptions, then prepare it for release.",
    client:
      "Choose someone to review test cases and flag anything that would make the new process difficult to use.",
    href: "/improvements",
    link: "View improvements",
  },
  {
    name: "Measurement and optimization",
    purpose: "Check how the change performs in daily use.",
    delaro:
      "We compare the latest results with the starting point, review exceptions and identify where to adjust the process.",
    client:
      "Check that the results match what your team sees. Bring any differences to your next review.",
    href: "/impact",
    link: "View impact",
  },
] as const;

export const stageIndex: Record<(typeof engagementStages)[number], number> = {
  onboarding: 0,
  map: 1,
  diagnose: 2,
  quantify: 2,
  prioritize: 2,
  architect: 3,
  implement: 4,
  measure: 5,
  improve: 5,
};

export function engagementIndex(stage: string) {
  return Object.hasOwn(stageIndex, stage)
    ? stageIndex[stage as keyof typeof stageIndex]
    : null;
}

export function showEngagement(data: WorkspaceAnalytics, view?: string) {
  if (view === "engagement") return true;
  if (view === "performance") return false;
  // Use all available history. A quiet week or stale connection shouldn't restart onboarding.
  return (
    !data.issues &&
    !data.amounts.length &&
    !data.time.length &&
    !data.flows.some(
      (flow) => flow.reported || flow.days.some((day) => day.runs > 0),
    )
  );
}
