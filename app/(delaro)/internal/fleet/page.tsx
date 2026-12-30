import { WorkflowPicker } from "@/components/workflows/workflow-picker";
import { dailyVolumePeak } from "@/lib/operating/workflow-selection";
import { internalSelection } from "@/lib/operating/internal-selection";
import { workflowScope } from "@/lib/operating/workflow-scope";
import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import { PortfolioStrip } from "@/components/operating/internal";
import { Volume } from "@/components/operating/charts";
import { PageHeader, PeriodSelector } from "@/components/operating/ui";
import { periodDays, todayUTC, periodUsage } from "@/lib/operating/dashboard";
import Link from "next/link";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { WorkflowTable, HealthRing } from "@/components/operating/workspace";
import { health, valueGroups } from "@/lib/operating/analytics";

export default async function Fleet({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string;
    workflows?: string;
    forClient?: string;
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
  const client = clients.find((c) => c.id === p.client);
  const picker = internalSelection(
    clients,
    p.client,
    p.forClient !== undefined && p.forClient !== (p.client || "") ? undefined : p.workflows,
  );
  const selected = picker.selected.flatMap((c) => {
    const matching = c.analytics.flows.filter(
      (f) =>
        (!p.status || health(f) === p.status) &&
        (!p.problems || health(f) !== "Healthy") &&
        (typeof p.q !== "string" || (c.name + " " + f.name).toLowerCase().includes(p.q.trim().toLowerCase())),
    );
    return matching.length
      ? [
          {
            ...c,
            analytics: workflowScope(
              c.analytics,
              matching.map((f) => f.id),
            ),
          },
        ]
      : [];
  });
  const rows = selected.flatMap((c) => c.analytics.flows.map((f) => ({ c, f })));
  const flows = rows.map((row) => row.f);
  const peak = dailyVolumePeak(flows, range, end);
  const settings = "/internal/workflows" + (client ? "?organizationId=" + client.id : "");
  const selection = flows.map((f) => f.id).join(",");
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
      <PageHeader title="Workflows" description="Compare runs, success rates and value by client.">
        <Link className="outline" href={settings + "#connect-workflow"}>Connect workflow →</Link>
        <PeriodSelector
          params={{ ...p, workflows: picker.param, forClient: undefined }}
          range={range}
          end={end}
        />
      </PageHeader>
      {clients.length > 0 && <WorkflowRealtime enabled />}
      <form className="dash-controls" key={JSON.stringify([p.q, p.client, p.status, p.sort])}>
        {picker.param && (
          <>
            <input type="hidden" name="workflows" value={picker.param} />
            <input type="hidden" name="forClient" value={p.client ?? ""} />
          </>
        )}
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
        <Link href={"/internal/fleet?range=" + range}>Reset filters</Link>
      </form>
      {!!picker.options.length && (
        <WorkflowPicker options={picker.options} selected={picker.ids} path="/internal/fleet" />
      )}
      {rows.length > 0 && <PortfolioStrip key={selection} clients={selected} range={range} end={end} fleet />}
      <section className="workflow-volumes" aria-labelledby="execution-volume">
        <header className="panel-head">
          <h2 id="execution-volume">Execution volume</h2>
          {rows.length > 0 && <Link
            href={{
              pathname: "/internal/results",
              query: {
                ...(client ? { client: client.id } : {}),
                workflows: selection || "none",
              },
            }}
          >
            Measurement &amp; value →
          </Link>}
          {!rows.length && <Link href={settings}>Connection settings →</Link>}
        </header>
        {rows.map(({ c, f }) => (
          <Volume
            compact
            internal
            key={c.id + ":" + f.id + ":" + range}
            range={range}
            end={end}
            flows={[f]}
            comparisonMax={peak}
            organization={{ id: c.id, name: c.name }}
          />
        ))}
        {!rows.length && (
          <p className="panel dash-empty" role="status">
            {picker.options.length && !picker.ids.length
              ? "Select a workflow to see its executions."
              : "No workflows match these filters."}
          </p>
        )}
      </section>
      {rows.length > 0 && <>
        <div className="panel-head">
          <h2>Workflow details</h2>
          <Link href={settings}>Connection settings →</Link>
        </div>
        <WorkflowTable
          range={range}
          end={end}
          rows={rows.map(({ c, f }) => ({ flow: f, data: c.analytics, org: c.id, client: c.name }))}
        />
        <div className="panel-head">
          <HealthRing flows={flows} />
        </div>
      </>}
    </main>
  );
}
