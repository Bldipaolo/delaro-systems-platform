import { ActivityWorkspace } from "@/components/activity/activity-views";
import { getClientOperationalActivity } from "@/lib/data/operational-events";
import { getClientWorkflows } from "@/lib/data/workflow-observability";
import { getClientIncidents } from "@/lib/data/incidents";

export default async function ActivityPage() {
  const [activity, workflows, incidents] = await Promise.all([getClientOperationalActivity(), getClientWorkflows(), getClientIncidents({limit:6})]);
  return <ActivityWorkspace activity={activity} workflows={workflows} incidents={incidents}/>;
}
