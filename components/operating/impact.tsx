import { LiveImpact } from "./live-impact";
import { dashboardValue, estimateDisplay } from "@/lib/operating/workflow-value";
import Link from "next/link";
import { Trend } from "./charts";
import { MeasureSpark } from "./spark";
import { Empty, MetricCard, Ring } from "./ui";
import { timeLabel, previousWindow } from "@/lib/operating/dashboard";
import {
  monthlyChange,
  number,
  series,
  timeGroups,
  contribution,
  valueLabel,
  valueGroups,
  money,
  type WorkspaceAnalytics,
  type Amount,
} from "@/lib/operating/analytics";

export function TimeChart({ data }: { data: WorkspaceAnalytics }) {
  const times = timeGroups(data);
  return (
    <section className="panel dash-trends">
      <h2>Time impact over time</h2>
      {times.length ? (
        times.map(([title, records]) => <Trend key={title} title={title} records={records} />)
      ) : (
        <Empty>Awaiting a verified baseline or documented labor or capacity measurements.</Empty>
      )}
    </section>
  );
}
export function Ranking({
  amounts,
  items,
  month,
}: {
  amounts: Amount[];
  items: Map<string, { name: string; href?: string }>;
  month: string;
}) {
  const groups = valueGroups(amounts);
  if (!groups.length) return <Empty>No verified contributions in this period.</Empty>;
  return (
    <>
      {groups.map((group) => {
        const ranked = contribution(group),
          { category, currency } = group[0];
        const safe = ranked.every((r) => r.share !== null && r.value >= 0 && items.has(r.id));
        return (
          <div key={category + currency}>
            <small>
              {category.replaceAll("_", " ")} · {currency}
            </small>
            {ranked.length ? (
              ranked.map((r) => {
                const item = items.get(r.id);
                const change = monthlyChange(
                  group.filter((a) => a.workflow === r.id).map((a) => ({ month: a.month, value: a.amount })),
                  month,
                );
                return (
                  <div key={r.id} className="dash-rank">
                    {item?.href ? (
                      <Link href={item.href}>{item.name} →</Link>
                    ) : (
                      <span>{item?.name ?? "Unassigned"}</span>
                    )}
                    <strong>{money(r.value, currency)}</strong>
                    {safe && <small>{number(100 * r.share!)}%</small>}
                    {safe && <i style={{ transform: "scaleX(" + r.share + ")" }} />}
                    {change != null && (
                      <small>
                        {change > 0 ? "+" : ""}
                        {number(change)}% vs previous month
                      </small>
                    )}
                  </div>
                );
              })
            ) : (
              <p>Workflow attribution is incomplete.</p>
            )}
          </div>
        );
      })}
    </>
  );
}
export function ImpactFigures({
  records = "/impact/records",
  data,
  example = false,
  clients,
  months = 0,
  source,
}: {
  records?: string;
  months?: number;
  source?: WorkspaceAnalytics;
  data: WorkspaceAnalytics;
  example?: boolean;
  clients?: { id: string; name: string; analytics: WorkspaceAnalytics }[];
}) {
  const groups = valueGroups(data.amounts),
    time = timeLabel(data);
  const items = new Map(
    data.flows.map((f) => {
      const org = clients?.find((c) => c.analytics.flows.some((w) => w.id === f.id));
      const href = example
        ? undefined
        : org
          ? "/internal/workflows/" + f.id + "?organizationId=" + org.id
          : "/workflows/" + f.id;
      return [f.id, { name: org ? org.name + " · " + f.name : f.name, href }];
    }),
  );
  const month = data.amounts.filter((a) => a.month === data.month);
  const history =
    groups.length === 1 ? series(data.amounts.map((a) => ({ month: a.month, value: a.amount }))) : [];
  const change = monthlyChange(history, data.month);
  const closed = example || data.month !== new Date().toISOString().slice(0, 7) + "-01";
  const single =
    groups.length === 1 && data.amounts.every((a) => a.amount >= 0) && data.amounts.some((a) => a.amount > 0);
  const prior = (group: Amount[]) => {
    if (!months || !source) return [];
    const full = source.amounts.filter(
      (r) => r.category === group[0].category && r.currency === group[0].currency,
    );
    const periods = (rows: Amount[]) => series(rows.map((r) => ({ month: r.month, value: r.amount })));
    return previousWindow(
      periods(group).map((p) => p.month),
      periods(full),
      months,
      new Date().toISOString().slice(0, 7) + "-01",
    );
  };
  const automatic = data.flows.filter((f) => f.estimate?.automatic);
  const manual = data.flows.filter((f) => f.estimate && !f.estimate.automatic);
  const estimates = (
    <>
      {automatic.map((flow) => {
        const item = items.get(flow.id)!;
        return (
          <LiveImpact
            key={flow.id}
            rule={flow.estimate!}
            name={item.name}
            href={item.href}
            month={data.month}
            scope={months ? "Selected months" : "To date"}
          />
        );
      })}
      {manual.length > 0 && (
        <section className="panel">
          <h2>Other workflow estimates · to date</h2>
          <div className="record-list">
            {manual.map((flow) => {
              const item = items.get(flow.id)!;
              const estimate = estimateDisplay(flow.estimate!);
              return (
                <Link key={flow.id} href={item.href!}>
                  <span>
                    {item.name}
                    <small>{estimate.calculation}</small>
                  </span>
                  <span>
                    {estimate.value}
                    <small>{estimate.note}</small>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
  // Only render financial analysis for workflows with a recorded financial period.
  if (automatic.length && !data.amounts.length)
    return (
      <>
        {estimates}
        {!!timeGroups(data).length && <TimeChart data={data} />}
      </>
    );
  const value = dashboardValue(data);
  const scope = months ? "Selected months" : "To date";
  return (
    <>
      <dl className="cards impact-band">
        <MetricCard
          label={example ? "Example value created" : "Value"}
          value={value.value}
          note={data.amounts.length ? "Verified · " + scope : value.note}
        >
          <MeasureSpark values={history.map((p) => p.cumulative)} label="Value by month" />
        </MetricCard>
        <MetricCard
          label={example ? "Final month" : "This month"}
          value={valueLabel(month)}
          note={
            change != null
              ? (change > 0 ? "+" : "") +
                number(change) +
                "% " +
                (closed ? "vs previous month" : "month to date vs prior full month")
              : month.length
                ? "Realized value"
                : "No verified period"
          }
        />
        <MetricCard label="Time impact" value={time.value} note={time.note} />
      </dl>
      {estimates}
      <div className="dash-analysis">
        <section className="panel dash-trends">
          <h2>Value created over time</h2>
          {groups.length ? (
            groups.map((g) => (
              <Trend
                priorWindow={prior(g)}
                key={g[0].category + g[0].currency}
                title={g[0].category.replaceAll("_", " ")}
                currency={g[0].currency}
                detail={g.map((a) => ({
                  month: a.month,
                  name: items.get(a.workflow ?? "")?.name ?? "Unattributed value",
                  value: a.amount,
                  href: items.get(a.workflow ?? "")?.href,
                }))}
                records={g.map((a) => ({ month: a.month, value: a.amount }))}
              />
            ))
          ) : (
            <Empty>Awaiting a verified realization period and supporting evidence.</Empty>
          )}
        </section>
        <TimeChart data={data} />
      </div>
      <div className={"dash-bottom" + (clients ? " internal-breakdown" : "")}>
        {clients && (
          <section className="panel">
            <h2>Contribution by client</h2>
            <Ranking
              amounts={clients.flatMap((c) => c.analytics.amounts.map((a) => ({ ...a, workflow: c.id })))}
              items={
                new Map(clients.map((c) => [c.id, { name: c.name, href: "/internal/fleet?client=" + c.id }]))
              }
              month={data.month}
            />
          </section>
        )}
        <section className="panel">
          <h2>Workflow contribution</h2>
          <Ranking amounts={data.amounts} items={items} month={data.month} />
        </section>
        <section className="panel">
          <h2>Value by category</h2>
          {groups.length ? (
            <div className="dash-composition">
              {single && <Ring parts={[1]}>100%</Ring>}
              <div>
                {[...groups]
                  .sort(
                    (a, b) =>
                      a[0].currency.localeCompare(b[0].currency) ||
                      b.reduce((n, r) => n + r.amount, 0) - a.reduce((n, r) => n + r.amount, 0),
                  )
                  .map((g) => (
                    <p key={g[0].category + g[0].currency}>
                      {g[0].category.replaceAll("_", " ")}
                      <strong>{valueLabel(g)}</strong>
                    </p>
                  ))}
              </div>
            </div>
          ) : (
            <Empty>Verified amounts will appear by category and currency.</Empty>
          )}
        </section>
        {!clients && (
          <section className="panel">
            <h2>{example ? "Example assumptions" : "Evidence"}</h2>
            {example ? (
              <p>Illustrative labor values only. No client evidence or published results.</p>
            ) : (
              <div className="record-list">
                <Link href={records + "#performance-title"}>Operational measurements →</Link>
                <Link href={records + "#realized-title"}>Realization history →</Link>
                <Link href={records + "#breakdown-title"}>Value calculations →</Link>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
