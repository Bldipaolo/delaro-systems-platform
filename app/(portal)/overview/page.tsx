import { getCurrentUserContext } from "@/lib/auth/context";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { OverviewAnalytics } from "@/components/operating/workspace";
import { reportFeed } from "@/lib/data/report-feed";
import { periodDays, todayUTC } from "@/lib/operating/dashboard";
export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const [data, ctx, query] = await Promise.all([clientAnalytics(), getCurrentUserContext(), searchParams]);
  return (
    <OverviewAnalytics
      data={data}
      organization={ctx?.organization.name ?? "the demo workspace"}
      range={periodDays(query.range)}
      end={todayUTC()}
      reports={await reportFeed(data.flows, {}, 5)}
    />
  );
}
