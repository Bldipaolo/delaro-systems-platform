import {health} from "@/lib/operating/analytics";
import {clientAnalytics} from "@/lib/data/workspace-analytics";
import {FlowRow} from "@/components/operating/workspace";
import {Volume} from "@/components/operating/charts";
export default async function WorkflowsPage() {
  const data=await clientAnalytics();
  return <main className="content op-dashboard"><header><h1>Workflows</h1><p className="registry-summary">{data.flows.length} monitored · {data.flows.filter(f=>health(f)==="Healthy").length} healthy · {data.flows.filter(f=>health(f)==="Needs attention").length} need attention</p></header>{data.flows.length?data.flows.map(f=><FlowRow key={f.id} flow={f} data={data}/>):<p>No workflows published yet.</p>}<Volume flows={data.flows}/></main>;
}
