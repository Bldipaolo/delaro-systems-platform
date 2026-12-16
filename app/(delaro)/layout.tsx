import { redirect } from "next/navigation";
import { DelaroShell } from "@/components/layout/delaro-shell";
import { getCurrentUserContext, isSupabaseConfigured } from "@/lib/auth/context";
import { canViewInternalWorkspace } from "@/lib/auth/permissions";

export default async function DelaroLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const context = await getCurrentUserContext();
  if (isSupabaseConfigured() && (!context || !canViewInternalWorkspace(context.role))) redirect("/overview");
  return <DelaroShell name={context?.profile?.fullName||context?.user.email||"Delaro team"} organization={context?.organization.name??"Demo workspace"} role={context?.role==="delaro_admin"?"Delaro admin":"Delaro consultant"} demoMode={!isSupabaseConfigured()}>{children}</DelaroShell>;
}
