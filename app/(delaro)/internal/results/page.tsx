import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import { rollup } from "@/lib/operating/dashboard";
import { PageHeader } from "@/components/operating/ui";
import { getInternalEconomicImpact } from "@/lib/data/economic-impact";
import { money } from "@/lib/operating/analytics";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { ImpactFigures } from "@/components/operating/impact";
import { Destination } from "@/components/operating/internal";
export default async function Results() {
  const clients = await portfolioAnalytics();
  const finance = new Map<string, Awaited<ReturnType<typeof getInternalEconomicImpact>>>();
  for (let i = 0; i < clients.length; i += 4)
    await Promise.all(
      clients.slice(i, i + 4).map(async (c) => finance.set(c.id, await getInternalEconomicImpact(c.id))),
    );
  const data = rollup(clients.map((c) => c.analytics));
  return (
    <main className="dash">
      <PageHeader
        title="Measurement & value"
        description="Set a value per unit of work and publish estimates separately from verified results."
      />
      {clients.length>0 && <WorkflowRealtime enabled/>}
      <section className="panel">
        <h2>Workflow value</h2>
        <div className="record-list">
          {clients.flatMap((c) =>
            c.analytics.flows.map((f) => (
              <a key={f.id} href={"/internal/workflows/" + f.id + "?organizationId=" + c.id + "#value"}>
                {c.name} · {f.name}
                <span>{f.estimate ? "Edit value" : f.hasValueDraft ? "Review draft" : "Set value"} →</span>
              </a>
            )),
          )}
          {!data.flows.length && <p>No registered workflows.</p>}
        </div>
      </section>
      <ImpactFigures data={data} clients={clients} />
      <section className="panel">
        <h2>Measurement gaps</h2>
        <div className="record-list">
          {clients.flatMap((c) =>
            c.analytics.flows
              .filter(
                (f) =>
                  !f.measure ||
                  (!f.hasValueDraft && !f.estimate && !c.analytics.amounts.some((a) => a.workflow === f.id)),
              )
              .map((f) => (
                <a key={f.id} href={"/internal/workflows/" + f.id + "?organizationId=" + c.id}>
                  {c.name} · {f.name}
                  <span>{f.measure ? "Value pending" : "No linked metric"} →</span>
                </a>
              )),
          )}
          {!data.flows.length && <p>No workflows registered.</p>}
        </div>
      </section>
      <h2>Measurement registry</h2>
      {clients.map((c) => (
        <article key={c.id} className="panel">
          <h3>{c.name}</h3>
          {c.analytics.flows.map((f) => (
            <p key={f.id}>
              {f.name} · {f.measure || "No linked measure"}
            </p>
          ))}
          <p>
            {
              c.analytics.flows.filter(
                (f) => !f.estimate && !c.analytics.amounts.some((a) => a.workflow === f.id),
              ).length
            }{" "}
            workflows without a published value
          </p>
          {finance
            .get(c.id)
            ?.models.filter((m) => m.valid)
            .map((m) => (
              <details className="model-audit" key={m.id}>
                <summary>{m.name} · Value stages</summary>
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
