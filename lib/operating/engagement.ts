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
    name: "Understand the work",
    summary:
      "We walk through a recent example with your team and find out where time gets lost.",
  },
  {
    name: "Choose what to change",
    summary:
      "We explain the options, costs and trade-offs. You decide what goes ahead.",
  },
  {
    name: "Make the change and check the results",
    summary:
      "We test the change with your team and compare the results with how things worked before.",
  },
] as const;

export const stageIndex: Record<(typeof engagementStages)[number], number> = {
  onboarding: 0,
  map: 0,
  diagnose: 1,
  quantify: 1,
  prioritize: 1,
  architect: 1,
  implement: 2,
  measure: 2,
  improve: 2,
};

const guidance = {
  onboarding: {
    delaro: "We’ll ask someone on your team to walk us through a typical task.",
    client:
      "Think of one thing that takes too long. A recent example is enough for our first conversation.",
  },
  map: {
    delaro:
      "We’re writing down who does what, from the first request to the finished job.",
    client:
      "When the steps are ready, check whether they match a normal day for your team.",
    href: "/operations",
    link: "See how work gets done",
  },
  diagnose: {
    delaro: "We’re looking at what causes delays or makes someone redo a task.",
    client: "Which part of the job would you most like to make easier?",
  },
  quantify: {
    delaro: "We’re estimating how much time the problem takes up.",
    client: "Think about how often it happens and how long it takes to fix.",
  },
  prioritize: {
    delaro: "We’re comparing the changes that could help your team.",
    client:
      "Consider which change would make the biggest difference to your day.",
    href: "/improvements",
    link: "See proposed changes",
  },
  architect: {
    delaro:
      "We’re laying out the proposed change, what it costs and which decisions stay with your team.",
    client:
      "Check what would change for the people doing the work. You can ask questions before anyone approves it.",
    href: "/decisions",
    link: "Review decisions",
  },
  implement: {
    delaro:
      "We’re putting the agreed change in place and testing it with everyday examples.",
    client:
      "Choose someone who knows the task well to try it and tell us what still feels difficult.",
    href: "/improvements",
    link: "See what’s changing",
  },
  measure: {
    delaro: "We’re comparing the results with how the job worked before.",
    client: "Does the time saved match what your team sees day to day?",
    href: "/impact",
    link: "See results",
  },
  improve: {
    delaro:
      "We’re looking for parts of the new process that still slow people down.",
    client: "Bring one example of something that could work better.",
    href: "/impact",
    link: "See results",
  },
} as const;

export function engagementGuidance(stage: string): {
  delaro: string;
  client: string;
  href?: string;
  link?: string;
} | null {
  return Object.hasOwn(guidance, stage)
    ? guidance[stage as keyof typeof guidance]
    : null;
}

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
