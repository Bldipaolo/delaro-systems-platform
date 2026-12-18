import { workflowScope } from "@/lib/operating/workflow-scope";
import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import { PortfolioStrip } from "@/components/operating/internal";
import { Volume } from "@/components/operating/charts";
import { PageHeader, PeriodSelector } from "@/components/operating/ui";
import { periodDays, todayUTC, periodUsage } from "@/lib/operating/dashboard";
import Link from "next/link";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { WorkflowTable, HealthRing } from "@/components/operating/workspace";
import { health, usage, valueGroups } from "@/lib/operating/analytics";

export default async function Fleet({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    client?: string;
    q?: string;
    sort?: string;
    problems?: string;
    status?: string;
  }>;
}) {
  const [clients, p] = await Promise.all([portfolioAnalytics(), searchParams]);
  const range = periodDays(p.range),
    end = todayUTC();
  const groups = new Set(
    clients.flatMap((c) => valueGroups(c.analytics.amounts).map((g) => g[0].category + "|" + g[0].currency)),
  );
  const selected = clients.filter(c => !p.client || c.id === p.client).flatMap(c => {
    const matching = c.analytics.flows.filter(f =>
      (!p.status || health(f) === p.status) &&
      (!p.problems || health(f) !== "Healthy") &&
      (!p.q || (c.name + " " + f.name).toLowerCase().includes(p.q.trim().toLowerCase()))
    );
    return matching.length ? [{...c, analytics: workflowScope(c.analytics, matching.map(f => f.id))}] : [];
  });
  const rows = selected.flatMap(c => c.analytics.flows.map(f => ({ c, f })));
  const flows = rows.map(row => row.f);
  const selection = flows.map(f => f.id).join(",");
  const amount = (r: (typeof rows)[number]) =>
    r.c.analytics.amounts
      .filter((a) => a.workflow === r.f.id && a.category + "|" + a.currency === p.sort)
      .reduce<number | null>((n, a) => (n ?? 0) + a.amount, null);
  rows.sort((a, b) => {
    if (p.sort === "process-hours") {
      const hours = (row: typeof a) => {
        const samples = row.c.analytics.time.filter((t) => t.workflow === row.f.id);
        return samples.length ? samples.reduce((sum, r) => sum + r.hours, 0) : -Infinity;
      };
      return hours(b) - hours(a);
    }
    if (p.sort === "usage") return periodUsage([b.f], range, end).runs - periodUsage([a.f], range, end).runs;
    if (p.sort === "health")
      return (
        Number(health(a.f) === "Healthy") - Number(health(b.f) === "Healthy") ||
        health(a.f).localeCompare(health(b.f))
      );
    if (p.sort && groups.has(p.sort)) return (amount(b) ?? -1) - (amount(a) ?? -1);
    return a.c.name.localeCompare(b.c.name) || a.f.name.localeCompare(b.f.name);
  });
  return (
    <main className="dash">
      <PageHeader title="Workflows" description="Execution health across authorized client workflows.">
        <PeriodSelector params={p} range={range} end={end} />
      </PageHeader>
      {clients.length>0 && <WorkflowRealtime enabled/>}
      <PortfolioStrip key={selection} clients={selected} range={range} end={end} fleet />
      <div className="dash-analysis">
        <Volume key={selection + range} range={range} end={end} flows={flows} internal />
        <div className="panel fleet-ring">
          <HealthRing flows={flows} />
        </div>
      </div>
      <div className="panel-head">
        <h2>Workflow registry</h2>
        <Link href="/internal/workflows#connect-workflow">Connect workflow →</Link>
      </div>
      <form className="dash-controls">
        <input type="hidden" name="range" value={range} />
        <label>
          Search
          <input name="q" defaultValue={p.q} placeholder="Client or workflow" />
        </label>
        <label>
          Client
          <select name="client" defaultValue={p.client}>
            <option value="">All clients</option>
            {clients.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select name="sort" defaultValue={p.sort ?? "client"}>
            <option value="client">Client name</option>
            <option value="process-hours">Verified process hours reduced</option>
            <option value="health">Workflow health</option>
            <option value="usage">Execution volume</option>
            {[...groups].map((k) => (
              <option key={k} value={k}>
                Verified {k.replaceAll("_", " ").replace("|", " · ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={p.status}>
            <option value="">All statuses</option>
            {["Healthy", "Needs attention", "Reporting stale", "Awaiting connection", "Disabled"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button className="outline">Apply</button>
      </form>
      <WorkflowTable
        range={range}
        end={end}
        rows={rows.map(({ c, f }) => ({ flow: f, data: c.analytics, org: c.id, client: c.name }))}
      />
      <Link href="/internal/workflows">Connection settings →</Link>
    </main>
  );
}
