import { dashboardValue } from "@/lib/operating/workflow-value";
import { periodUsage, asPercent, timeLabel, liveCount, rollup } from "@/lib/operating/dashboard";
import { Badge, MetricCard as Kpi } from "./ui";
import { switchOrganization } from "@/app/(delaro)/clients/actions";
import type { ClientDirectoryEntry } from "@/lib/data/client-administration";
import { Spark } from "./spark";
import Link from "next/link";
import { openClientRecord } from "@/app/(delaro)/portfolio/actions";
import { portfolioAnalytics } from "@/lib/data/workspace-analytics";
import { health, number, usage } from "@/lib/operating/analytics";

type Client = Awaited<ReturnType<typeof portfolioAnalytics>>[number];
export function Destination({ c, href, children }: { c: Client; href: string; children: React.ReactNode }) {
  return c.active ? (
    <Link href={href}>{children}</Link>
  ) : (
    <form action={openClientRecord.bind(null, c.id, href)}>
      <button>{children}</button>
    </form>
  );
}
export function PortfolioStrip({
  clients,
  range,
  end,
  fleet = false,
}: {
  clients: Client[];
  range: number;
  end: string;
  fleet?: boolean;
}) {
  const data = rollup(clients.map((c) => c.analytics)),
    count = periodUsage(data.flows, range, end),
    time = timeLabel(data);
  return (
    <dl className="strip panel">
      <Kpi label={fleet ? "Clients" : "Client workspaces"} value={number(clients.length)} />
      <Kpi label="Live workflows" value={number(liveCount(data.flows))} />
      <Kpi label={"Executions (" + range + "D)"} value={number(count.runs)} />
      {fleet && <Kpi label="Success rate" value={asPercent(count.reliability)} />}
      <Kpi label="Time impact" value={time.value} note={time.note} />
      <Kpi label="Value" {...dashboardValue(data)} />
      <Kpi label={fleet ? "Failures" : "Active issues"} value={number(fleet ? count.failed : data.issues)} />
    </dl>
  );
}
export function ClientTable({
  clients,
  range,
  end,
  directory,
}: {
  clients: Client[];
  range: number;
  end: string;
  directory?: ClientDirectoryEntry[];
}) {
  const entries = new Map(directory?.map((c) => [c.id, c]));
  const titles = [
    "Client",
    "Workflows",
    "Executions (" + range + "D)",
    ...(directory ? ["Health", "Last report"] : ["Success rate", "Time impact"]),
    "Value",
    "14D trend",
    "Issues",
  ];
  return (
    <div className="dash-table-wrap">
      <table className="dash-table">
        <thead>
          <tr>
            {titles.map((t) => (
              <th scope="col" key={t}>
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {clients.map((c) => {
            const a = c.analytics,
              stats = periodUsage(a.flows, range, end),
              last = a.flows
                .map((f) => f.reported)
                .filter(Boolean)
                .sort()
                .at(-1);
            const entry = entries.get(c.id),
              monitoring = a.flows.some((f) => health(f) !== "Healthy");
            const tone = a.issues
              ? "Issues"
              : monitoring
                ? "Monitoring"
                : a.flows.length
                  ? "Healthy"
                  : "Inactive";
            return (
              <tr key={c.id}>
                <th scope="row">
                  <Link href={"/internal/fleet?client=" + c.id}>{c.name} →</Link>
                  {entry && (
                    <small>
                      {entry.status} · {entry.engagementStage} · {entry.activeImprovements} improvements ·{" "}
                      {entry.outstandingDecisions} decisions
                    </small>
                  )}
                  {entry &&
                    (entry.active ? (
                      <Link href="/internal/operations">Operating model →</Link>
                    ) : (
                      <form action={switchOrganization}>
                        <input type="hidden" name="organizationId" value={entry.id} />
                        <button>Switch workspace</button>
                      </form>
                    ))}
                </th>
                <td data-label="Workflows">{a.flows.length}</td>
                <td data-label="Executions">{number(stats.runs)}</td>
                {directory ? (
                  <>
                    <td data-label="Health">
                      <Badge state={tone}>{tone === "Inactive" ? "No workflows" : tone}</Badge>
                    </td>
                    <td data-label="Last report">
                      {last
                        ? new Date(last).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            timeZone: "UTC",
                          })
                        : "—"}
                    </td>
                  </>
                ) : (
                  <>
                    <td data-label="Success rate">{asPercent(stats.reliability)}</td>
                    <td data-label="Time impact">{timeLabel(a).value}</td>
                  </>
                )}
                <td data-label="Value">
                  {dashboardValue(a).value}
                  <small>{dashboardValue(a).note}</small>
                </td>
                <td data-label="14D trend">
                  <Spark flows={a.flows} end={end} />
                </td>
                <td data-label="Issues">
                  <Link href={"/internal/issues?client=" + c.id}>{a.issues}</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!clients.length && <p className="table-empty">No client workspaces match this view.</p>}
    </div>
  );
}
