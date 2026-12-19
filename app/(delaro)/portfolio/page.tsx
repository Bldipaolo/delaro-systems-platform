import { WorkflowRealtime } from "@/components/workflows/workflow-realtime";
import { Ranking, TimeChart } from "@/components/operating/impact";
import { periodDays, todayUTC, rollup } from "@/lib/operating/dashboard";
import { PageHeader, PeriodSelector } from "@/components/operating/ui";
import { Volume } from "@/components/operating/charts";
import { timeGroups } from "@/lib/operating/analytics";
import Link from "next/link";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { compareRecords } from "@/lib/portfolio/action-center";
import { ClientTable, PortfolioStrip, Destination } from "@/components/operating/internal";
export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const clients = await portfolioAnalytics();
  const actions = clients
    .flatMap((c) => c.records.filter((r) => r.section === "action").map((r) => ({ c, r })))
    .sort((a, b) => compareRecords(a.r, b.r));
  const range = periodDays((await searchParams).range),
    end = todayUTC();
  const data = rollup(clients.map((c) => c.analytics));
  return (
    <main className="dash">
      <PageHeader
        title="Portfolio"
        description="Operational performance, value and health across all clients."
      >
        <PeriodSelector range={range} end={end} />
      </PageHeader>
      {clients.length > 0 && <WorkflowRealtime enabled />}
      <PortfolioStrip clients={clients} range={range} end={end} />
      <section>
        <header className="panel-head">
          <h2>Clients</h2>
          <Link href="/clients">Manage clients →</Link>
        </header>
        <ClientTable clients={clients} range={range} end={end} />
      </section>
      {data.flows.length > 0 && <Volume key={range} flows={data.flows} range={range} end={end} internal />}
      {(data.amounts.length > 0 || timeGroups(data).length > 0) && (
        <div className={data.amounts.length && timeGroups(data).length ? "dash-pair" : ""}>
          {data.amounts.length > 0 && (
            <section className="panel">
              <h2>Realized value by client</h2>
              <Ranking
                amounts={clients.flatMap((c) => c.analytics.amounts.map((a) => ({ ...a, workflow: c.id })))}
                items={
                  new Map(
                    clients.map((c) => [
                      c.id,
                      { name: c.name, href: "/internal/fleet?client=" + c.id + "&range=" + range },
                    ]),
                  )
                }
                month={data.month}
              />
            </section>
          )}
          {timeGroups(data).length > 0 && <TimeChart data={data} />}
        </div>
      )}
      <section className="panel">
        <header className="panel-head">
          <h2>Needs attention</h2>
          <Link href="/portfolio/review">All reviews →</Link>
        </header>
        {actions.slice(0, 4).map(({ c, r }) => (
          <article className="op-flow" key={c.id + r.kind + r.record_id}>
            <div>
              <small>
                {c.name} · {r.subject}
              </small>
              <h3>{r.title}</h3>
            </div>
            <div>
              <p>{r.reason}</p>
              <Destination c={c} href={r.href}>
                Review →
              </Destination>
            </div>
          </article>
        ))}
        {!actions.length && <p>No reviews pending.</p>}
      </section>
      <details>
        <summary>Consulting tools</summary>
        <nav className="op-links">
          {[
            ["Operations", "/internal/operations"],
            ["Constraints", "/internal/constraints"],
            ["Opportunities", "/opportunities"],
            ["Intelligence", "/internal/intelligence"],
            ["Business cases", "/internal/business-cases"],
            ["Improvements", "/internal/initiatives"],
            ["Implementations", "/internal/implementations"],
            ["Decisions", "/internal/decisions"],
          ].map(([label, href]) => (
            <Link href={href} key={href}>
              {label}
            </Link>
          ))}
        </nav>
      </details>
    </main>
  );
}
