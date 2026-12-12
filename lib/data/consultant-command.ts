import { requireInternalUserContext } from "@/lib/auth/context";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import type { ActionRecord, ClientWorkspace } from "@/lib/portfolio/action-center";

export async function getConsultantCommand() {
  const context = await requireInternalUserContext();
  if (!context) return { clients: [] as ClientWorkspace[], activeId: "", demo: true };
  const db = await createClient();
  if (!db) throw new Error("The consultant workspace is unavailable.");
  const allowed = new Set(context.memberships.filter(m => m.status === "active" && canViewInternalWorkspace(m.role)).map(m => m.organizationId));
  const organizations = context.organizations.filter(o => allowed.has(o.id)).sort((a,b) => a.name.localeCompare(b.name));
  const clients: ClientWorkspace[] = [];
  for (let offset = 0; offset < organizations.length; offset += 6) {
    const batch = await Promise.all(organizations.slice(offset, offset+6).map(async org => {
      const { data, error } = await db.rpc("consultant_action_center", { client_id: org.id });
      if (error) throw new Error("Unable to load the consultant action center.", { cause: error });
      return { id: org.id, name: org.name, records: (data ?? []) as ActionRecord[] };
    }));
    clients.push(...batch);
  }
  return { clients, activeId: context.organization.id, demo: false };
}
