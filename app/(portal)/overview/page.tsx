import { getCurrentUserContext } from "@/lib/auth/context";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { OverviewAnalytics } from "@/components/operating/workspace";
import { EngagementPlan } from "@/components/operating/engagement-plan";
import { getClientDecisions } from "@/lib/data/decisions";
import { reportFeed } from "@/lib/data/report-feed";
import { periodDays, todayUTC } from "@/lib/operating/dashboard";
import { showEngagement } from "@/lib/operating/engagement";
import { demoOverview } from "@/lib/domain";

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; view?: string }>;
}) {
  const [data, ctx, query] = await Promise.all([
    clientAnalytics(),
    getCurrentUserContext(),
    searchParams,
  ]);
  const organization = ctx?.organization.name ?? demoOverview.organizationName;
  const range = periodDays(query.range);
  if (showEngagement(data, query.view)) {
    const readOnly = ctx?.role === "read_only";
    return (
      <EngagementPlan
        organization={organization}
        range={range}
        stage={ctx?.organization.engagementStage ?? "map"}
        readOnly={readOnly}
        decisions={readOnly ? [] : await getClientDecisions()}
      />
    );
  }
  return (
    <OverviewAnalytics
      data={data}
      organization={organization}
      range={range}
      end={todayUTC()}
      reports={await reportFeed(data.flows, {}, 5)}
    />
  );
}
