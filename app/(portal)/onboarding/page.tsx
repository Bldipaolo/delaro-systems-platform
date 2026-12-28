import { EngagementPlan } from "@/components/operating/engagement-plan";
import { getCurrentUserContext } from "@/lib/auth/context";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { demoOverview } from "@/lib/domain";
import { periodDays } from "@/lib/operating/dashboard";

export const metadata = { title: "Client onboarding | Delaro Systems" };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const [data, ctx, query] = await Promise.all([
    clientAnalytics(),
    getCurrentUserContext(),
    searchParams,
  ]);
  return (
    <EngagementPlan
      organization={ctx?.organization.name ?? demoOverview.organizationName}
      range={periodDays(query.range)}
      stage={ctx?.organization.engagementStage ?? "onboarding"}
      data={data}
    />
  );
}
