import { getCurrentUserContext } from "@/lib/auth/context";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { OverviewAnalytics } from "@/components/operating/workspace";
import { reportFeed } from "@/lib/data/report-feed";
import { periodDays, todayUTC } from "@/lib/operating/dashboard";
import { demoOverview } from "@/lib/domain";

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const [data, ctx, query] = await Promise.all([
    clientAnalytics(),
    getCurrentUserContext(),
    searchParams,
  ]);
  const organization = ctx?.organization.name ?? demoOverview.organizationName;
  const range = periodDays(query.range);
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
