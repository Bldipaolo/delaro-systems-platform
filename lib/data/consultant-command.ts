import { requireInternalUserContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";

const queues = [
  ["incidents", ["open","acknowledged","investigating","mitigating","monitoring"], "Review active incidents", "/internal/incidents"],
  ["measurement_sources", ["stale","failed","authentication_required","degraded"], "Restore measurement sources", "/internal/data-sources"],
  ["operational_signals", ["active","acknowledged"], "Review operational signals", "/internal/intelligence"],
  ["constraint_hypotheses", ["candidate"], "Review possible constraints", "/internal/intelligence/constraints"],
  ["constraint_investigations", ["open","gathering_evidence","analyzing","ready_for_recommendation"], "Continue investigations", "/internal/intelligence/investigations"],
  ["investigation_recommendations", ["under_review"], "Review recommendations", "/internal/intelligence/recommendations"],
] as const;

export async function getConsultantCommand() {
  const context = await requireInternalUserContext();
  if (!context) return { name: "Demo workspace", measurements: [], queue: [] };
  const client = await createClient();
  if (!client) throw new Error("Client workspace unavailable");
  const org = context.organization.id;
  const [metrics, queue] = await Promise.all([
    client.from("command_measurements").select("*").eq("organization_id",org).order("workflow_name").limit(30),
    Promise.all(queues.map(async ([table,statuses,label,href]) => {
      const {count,error} = await client.from(table).select("id",{count:"exact",head:true}).eq("organization_id",org).in("status",[...statuses]);
      if (error) throw new Error("Unable to load consultant queue");
      return {label,href,count:count ?? 0};
    })),
  ]);
  if (metrics.error) throw new Error("Unable to load workflow measurements");
  return { name:context.organization.name, measurements:metrics.data ?? [], queue:queue.filter(item=>item.count>0) };
}
