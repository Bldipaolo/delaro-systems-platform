import Link from "next/link";
import { WorkflowPicker } from "@/components/workflows/workflow-picker";
import { internalSelection } from "@/lib/operating/internal-selection";
import { estimateRange, runLabel } from "@/lib/operating/workflow-value";
import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import { byMonth, todayUTC } from "@/lib/operating/dashboard";
import { PageHeader, PeriodSelector } from "@/components/operating/ui";
import { getInternalEconomicImpact } from "@/lib/data/economic-impact";
import { money } from "@/lib/operating/analytics";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { ImpactFigures } from "@/components/operating/impact";
import { Destination } from "@/components/operating/internal";
export default async function Results({
  searchParams,
}: {
  searchParams: Promise<{ client?: string; workflows?: string; months?: string }>;
}) {
  const [authorized, p] = await Promise.all([portfolioAnalytics(), searchParams]);
  const picker = internalSelection(authorized, p.client, p.workflows);
  const clients = picker.selected;
  const months = ["3", "6", "12"].includes(p.months ?? "") ? Number(p.months) : 0;
  const month = clients[0]?.analytics.month ?? todayUTC().slice(0, 7) + "-01";
  const finance = new Map<string, Awaited<ReturnType<typeof getInternalEconomicImpact>>>();
  for (let i = 0; i < clients.length; i += 4)
    await Promise.all(
      clients.slice(i, i + 4).map(async (c) => {
        // Shared and unassigned models belong only in the full client registry.
        if (p.workflows !== undefined && c.analytics.flows.length !== 1) return;
        finance.set(
          c.id,
          await getInternalEconomicImpact(
            c.id,
            p.workflows === undefined ? undefined : c.analytics.flows[0].id,
          ),
        );
      }),
    );
  const gaps = clients.flatMap((c) =>
    c.analytics.flows.flatMap((f) => {
      const missing = [];
      if (!f.measure) missing.push("No linked metric");
      if (!f.estimate && !c.analytics.amounts.some((a) => a.workflow === f.id))
        missing.push(f.hasValueDraft ? "Draft rate" : "No live rate");
      return missing.length ? [{ c, f, label: missing.join(" · ") }] : [];
    }),
  );
  return (
    <main className="dash">
      <PageHeader
        title="Measurement & value"
        description="Review live estimates, evidence and verified results by client."
      >
        <PeriodSelector
          monthly
          range={months}
          end={month}
          params={{ client: p.client, workflows: picker.param }}
        />
      </PageHeader>
      {authorized.length > 0 && <WorkflowRealtime enabled />}
      <form className="dash-controls" key={p.client}>
        <input type="hidden" name="months" value={months} />
        <label>
          Client
          <select name="client" defaultValue={p.client ?? ""}>
            <option value="">All clients</option>
            {authorized.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button className="outline">Open client</button>
        <Link href="/internal/results">Reset filters</Link>
      </form>
      {!!picker.options.length && (
        <WorkflowPicker options={picker.options} selected={picker.ids} path="/internal/results" />
      )}
      <section className="panel">
        <h2>Workflow rates</h2>
        <div className="record-list">
          {clients.flatMap((c) =>
            byMonth(c.analytics, months).flows.map((f) => (
              <Link key={f.id} href={"/internal/workflows/" + f.id + "?organizationId=" + c.id + "#value"}>
                {c.name} · {f.name}
                <span>
                  {f.estimate
                    ? estimateRange(f.estimate) + " per run · " + runLabel(f.estimate.count) + " · Edit rate"
                    : f.hasValueDraft
                      ? "Review draft"
                      : "Set rate"}{" "}
                  →
                </span>
              </Link>
            )),
          )}
          {!clients.some((c) => c.analytics.flows.length) && (
            <p>No workflows selected. Choose a workflow or reset filters.</p>
          )}
        </div>
      </section>
      {clients.map((c) => {
        const data = byMonth(c.analytics, months);
        if (!data.flows.some((f) => f.estimate) && !data.amounts.length && !data.time.length) return null;
        return (
          <section className="internal-client-impact" key={c.id + ":" + months}>
            <header className="panel-head">
              <h2>{c.name}</h2>
              <Link
                href={{
                  pathname: "/internal/fleet",
                  query: {
                    client: c.id,
                    ...(picker.param ? { workflows: c.analytics.flows.map((f) => f.id).join(",") } : {}),
                  },
                }}
              >
                Execution volume →
              </Link>
            </header>
            <ImpactFigures
              data={data}
              source={c.analytics}
              months={months}
              clients={[{ ...c, analytics: data }]}
            />
          </section>
        );
      })}
      {gaps.length > 0 && (
        <section className="panel">
          <h2>Measurement gaps</h2>
          <div className="record-list">
            {gaps.map(({ c, f, label }) => (
              <Link key={f.id} href={"/internal/workflows/" + f.id + "?organizationId=" + c.id}>
                {c.name} · {f.name}
                <span>{label} →</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {!!clients.length && <h2>Measurement registry</h2>}
      {clients.map((c) => (
        <article key={c.id} className="panel">
          <h3>{c.name}</h3>
          {c.analytics.flows.map((f) => (
            <p key={f.id}>
              <Link href={"/internal/workflows/" + f.id + "?organizationId=" + c.id}>{f.name} →</Link> ·{" "}
              {f.measure || "No linked measure"}
            </p>
          ))}
          <p>
            {
              c.analytics.flows.filter(
                (f) => !f.estimate && !c.analytics.amounts.some((a) => a.workflow === f.id),
              ).length
            }{" "}
            workflows without a rate or measured value
          </p>
          {picker.param && c.analytics.flows.length > 1 && (
            <p>Select one workflow to inspect its financial models and supporting evidence.</p>
          )}
          {finance
            .get(c.id)
            ?.models.filter((m) => m.valid)
            .map((m) => (
              <details className="model-audit" key={m.id}>
                <summary>{m.name} · Value stages to date</summary>
                <dl>
                  {(
                    [
                      ["Estimated annual", m.expectedAnnualValue],
                      ["Observed", m.observedEconomicValue],
                      ["Realized", m.realizedValue],
                      ["Verified realized", m.verifiedRealizedValue],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value == null ? "Pending" : money(value, m.currencyCode)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))}
          <nav className="op-links">
            <Destination c={c} href="/measurement">
              Measurement workbench →
            </Destination>
            <Destination c={c} href="/internal/value-realization">
              Value models &amp; estimates →
            </Destination>
          </nav>
        </article>
      ))}
    </main>
  );
}
