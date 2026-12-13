"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireInternalUserContext } from "@/lib/auth/context";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";

export async function openClientRecord(org: string, href: string) {
  const context = await requireInternalUserContext();
  if (!context?.memberships.some(m => m.organizationId === org && m.status === "active" && canViewInternalWorkspace(m.role))) {
    throw new Error("Internal client membership required.");
  }
  if (!/^\/(?:internal\/(?:incidents|exceptions|workflows|implementations|data-sources|intelligence|value-realization)|measurement)(?:[/?#][a-zA-Z0-9/?#=&_-]*)?$/.test(href)) {
    throw new Error("Invalid workspace destination.");
  }
  (await cookies()).set("delaro_active_organization",org,{ httpOnly:true, sameSite:"lax", secure:process.env.NODE_ENV==="production",path:"/",maxAge:31536000 });
  redirect(href);
}
