import { ActivityWorkspace } from "@/components/activity/activity-views";
import { getClientOperationalActivity } from "@/lib/data/operational-events";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { reportFeed,type ReportFilters } from "@/lib/data/report-feed";
import { getClientIncidents } from "@/lib/data/incidents";
import { reportDay } from "@/lib/operating/analytics";

export default async function ActivityPage({searchParams}:{searchParams:Promise<ReportFilters>}) {
  const [activity, data, incidents, query] = await Promise.all([getClientOperationalActivity(), clientAnalytics(), getClientIncidents({limit:6}),searchParams]);
  const filters={workflow:typeof query.workflow==="string"?query.workflow:undefined,
    status:typeof query.status==="string"?query.status:undefined,
    day:reportDay(query.day)??reportDay(query.period),period:query.period==="7"||query.period==="1"?query.period:"30"};
  const reports=await reportFeed(data.flows,filters);
  return <ActivityWorkspace activity={activity} workflows={data.flows} incidents={incidents} reports={reports} filters={filters}/>;
}
