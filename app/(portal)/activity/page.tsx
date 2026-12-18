import { notFound } from "next/navigation";
import { ActivityWorkspace } from "@/components/activity/activity-views";
import { getClientOperationalActivity } from "@/lib/data/operational-events";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { reportFeed,type ReportFilters } from "@/lib/data/report-feed";
import { getClientIncidents } from "@/lib/data/incidents";
import { reportDay } from "@/lib/operating/analytics";

export default async function ActivityPage({searchParams}:{searchParams:Promise<ReportFilters>}) {
  const [data, query] = await Promise.all([clientAnalytics(), searchParams]);
  const workflow = query.workflow || undefined;
  if (workflow && !data.flows.some(f => f.id === workflow)) notFound();
  const filters={workflow,
    status:typeof query.status==="string"?query.status:undefined,
    day:reportDay(query.day)??reportDay(query.period),period:query.period==="7"||query.period==="1"?query.period:"30"};
  const [reports, incidents, activity] = await Promise.all([
    reportFeed(data.flows,filters),
    getClientIncidents({limit:6,workflowId:workflow}),
    workflow ? null : getClientOperationalActivity(),
  ]);
  return <ActivityWorkspace key={workflow ?? "all"} activity={activity} workflows={data.flows.map(({id,name})=>({id,name}))} incidents={incidents} reports={reports} filters={filters}/>;
}
