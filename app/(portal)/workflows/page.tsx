import {clientAnalytics} from "@/lib/data/workspace-analytics";
import {FlowRow} from "@/components/operating/workspace";
import {Volume} from "@/components/operating/charts";
export default async function WorkflowsPage() {
  const data=await clientAnalytics();
  return <main className="content op-dashboard"><h1>Workflows</h1>{data.flows.length?data.flows.map(f=><FlowRow key={f.id} flow={f} data={data}/>):<p>No workflows published yet.</p>}<Volume flows={data.flows}/></main>;
}
