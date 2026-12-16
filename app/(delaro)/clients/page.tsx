import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { ClientTable } from "@/components/operating/internal";
import { todayUTC } from "@/lib/operating/dashboard";
import { ClientsView } from "@/components/internal/clients-view";
import { requireInternalUserContext } from "@/lib/auth/context";
import { canAdministerOrganizations } from "@/lib/auth/permissions";
import { getClientAdministration } from "@/lib/data/client-administration";
import { demoOverview } from "@/lib/domain";

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const context = await requireInternalUserContext();
  const [administration, clients, p] = await Promise.all([
    context ? getClientAdministration() : null,
    portfolioAnalytics(),
    searchParams,
  ]);
  const q = typeof p.q === "string" ? p.q.trim() : "";
  const directory = (
    <section>
      <form className="dash-controls" role="search">
        <input
          type="search"
          name="q"
          aria-label="Search clients"
          defaultValue={q}
          placeholder="Search clients…"
        />
        <button className="outline">Filter</button>
      </form>
      <ClientTable
        clients={clients.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))}
        range={30}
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
