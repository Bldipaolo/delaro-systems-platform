import { getCurrentUserContext } from "@/lib/auth/context";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";
import { database, internalOrgs } from "@/lib/support/data";
export async function GET(request: Request) {
  const ctx = await getCurrentUserContext();
  const internal = new URL(request.url).searchParams.get("view") === "internal";
  const headers = { "Cache-Control": "private, no-store" };
  if (!ctx || (internal && !canViewInternalWorkspace(ctx.role)))
    return new Response(null, { status: 403, headers });
  const db = await database();
  const { count, error } = await (internal
    ? db
        .from("support_requests")
        .select("id", { head: true, count: "exact" })
        .in("organization_id", internalOrgs(ctx))
        .eq("status", "open")
    : db
        .from("workspace_notifications")
        .select("item_id", { head: true, count: "exact" })
        .eq("organization_id", ctx.organization.id)
        .eq("membership_id", ctx.membership.id)
        .is("read_at", null));
  if (error) return new Response(null, { status: 503, headers });
  return Response.json({ count }, { headers });
}
