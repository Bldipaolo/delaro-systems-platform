import "./onboarding.css";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { ClientTable } from "@/components/operating/internal";
import { PeriodSelector } from "@/components/operating/ui";
import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import { periodDays, todayUTC } from "@/lib/operating/dashboard";
import { ClientsView } from "@/components/internal/clients-view";
import { requireInternalUserContext } from "@/lib/auth/context";
import { canAdministerOrganizations } from "@/lib/auth/permissions";
import { getClientAdministration } from "@/lib/data/client-administration";
import { demoOverview } from "@/lib/domain";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; range?: string }>;
}) {
  const context = await requireInternalUserContext();
  const [administration, clients, p] = await Promise.all([
    context ? getClientAdministration() : null,
    portfolioAnalytics(),
    searchParams,
  ]);
  const q = typeof p.q === "string" ? p.q.trim() : "";
  const range = periodDays(p.range);
  const directory = (
    <section>
      {clients.length > 0 && <WorkflowRealtime enabled />}
      <div className="panel-head">
        <form className="dash-controls" role="search">
          <input type="hidden" name="range" value={range} />
          <input
            type="search"
            name="q"
            aria-label="Search clients"
            defaultValue={q}
            placeholder="Search clients…"
          />
          <button className="outline">Filter</button>
        </form>
        <PeriodSelector range={range} end={todayUTC()} params={{ q }} />
      </div>
      <ClientTable
        clients={clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))}
        range={range}
        end={todayUTC()}
        directory={administration?.clients ?? []}
      />
    </section>
  );
  return (
    <ClientsView
      directory={directory}
      organizationName={context?.organization.name ?? demoOverview.organizationName}
      industry={context?.organization.industry ?? demoOverview.organizationIndustry}
      status={context?.organization.status ?? "Demo"}
      demo={!context}
      clients={administration?.clients ?? []}
      memberships={administration?.memberships ?? []}
      canAdminister={Boolean(context && canAdministerOrganizations(context.role))}
    />
  );
}
