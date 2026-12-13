import {WorkflowRealtime} from "@/components/workflows/workflow-realtime";
import {isSupabaseConfigured} from "@/lib/auth/context";
import {clientAnalytics} from "@/lib/data/workspace-analytics";
import {OverviewAnalytics} from "@/components/operating/workspace";
export default async function OverviewPage() { return <OverviewAnalytics data={await clientAnalytics()} updates={isSupabaseConfigured()?<WorkflowRealtime enabled/>:undefined}/>; }
