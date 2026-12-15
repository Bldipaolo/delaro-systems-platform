import {WorkflowRealtime} from "@/components/workflows/workflow-realtime";
import {isSupabaseConfigured} from "@/lib/auth/context";
import {clientAnalytics} from "@/lib/data/workspace-analytics";
import {OverviewAnalytics} from "@/components/operating/workspace";
import {reportFeed} from "@/lib/data/report-feed";
export default async function OverviewPage() { const data=await clientAnalytics(); return <OverviewAnalytics data={data} reports={await reportFeed(data.flows,{},4)} updates={isSupabaseConfigured()?<WorkflowRealtime enabled/>:undefined}/>; }
