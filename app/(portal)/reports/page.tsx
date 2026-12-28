import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/operating/ui";
import { loadMonthlyReport } from "@/lib/data/monthly-report";
import { monthName } from "@/lib/reports/monthly";
import { number } from "@/lib/operating/analytics";
import "./reports.css";

export const metadata = { title: "Monthly reports | Delaro Systems" };
export const dynamic = "force-dynamic";

export default async function Reports({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const report = await loadMonthlyReport((await searchParams).month);
  if (!report) notFound();
  const { period, total, rows, values, issues, deliveries } = report;
  const peak = Math.max(...report.daily.map((d) => d.runs));
  return (
    <main className="dash monthly">
      <PageHeader title="Reports" description={report.organization}>
        <div className="report-tools">
          <form action="/reports">
            <select
              name="month"
              aria-label="Reporting month"
              key={period.month}
              defaultValue={period.month}
            >
              {period.months.map((month, i) => (
                <option key={month} value={month}>
                  {monthName(month)}
                  {!i ? " · to date" : ""}
                </option>
              ))}
            </select>
            <button>View</button>
          </form>
          <a href={"/reports/pdf?month=" + period.month} download>
            Download PDF <span aria-hidden="true">↓</span>
          </a>
        </div>
      </PageHeader>
      <section className="report-lead">
        <div className="report-intro">
          <div>
            <p className="report-kicker">
              {report.demo ? "Illustrative demo · " : ""}
              {period.partial ? "Month to date" : "Executive summary"}
            </p>
            <h2>{report.title}</h2>
            <p>{report.summary}</p>
            {!report.hasActivity && !period.partial && (
              <Link href={"/reports?month=" + period.months[0]}>View this month →</Link>
            )}
          </div>
          {peak > 0 && (
            <figure>
              <figcaption>
                Daily runs <span>Peak {number(peak)}</span>
              </figcaption>
              <div className="report-bars" aria-hidden="true">
                {report.daily.map((d) => (
                  <i
                    key={d.day}
                    title={"Day " + d.day + " · " + d.runs + " runs"}
                    style={{ height: Math.max(1, (d.runs * 100) / peak) + "%" }}
                  />
                ))}
              </div>
              <div className="report-axis">
                <span>Day 1</span>
                {report.daily.length > 1 && <span>Day {report.daily.length}</span>}
              </div>
              <details className="report-days">
                <summary>Daily totals</summary>
                <dl>
                  {report.daily.map((d) => (
                    <div key={d.day}>
                      <dt>Day {d.day}</dt>
                      <dd>{number(d.runs)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </figure>
          )}
        </div>
        <dl className="report-kpis">
          <div>
            <dt>Workflows with runs</dt>
            <dd>{number(rows.length)}</dd>
          </div>
          <div>
            <dt>Runs</dt>
            <dd>{number(total.runs)}</dd>
          </div>
          <div>
            <dt>Success rate</dt>
            <dd>{report.success}</dd>
          </div>
          <div>
            <dt>Estimated time saved</dt>
            <dd>{report.time}</dd>
          </div>
        </dl>
      </section>
      {rows.length > 0 && (
        <section className="report-block">
          <h2>Workflow performance</h2>
          <div className="report-table">
            <div className="report-head" aria-hidden="true">
              <span>Workflow</span>
              <span>Runs</span>
              <span>Failed</span>
              <span>Success rate</span>
              <span>Estimate</span>
            </div>
            {rows.map((r) => (
              <div className="report-row" key={r.id}>
                <Link href={"/workflows/" + encodeURIComponent(r.id)}>{r.name} ↗</Link>
                <span>
                  <small>Runs</small>
                  {number(r.runs)}
                </span>
                <span>
                  <small>Failed</small>
                  {number(r.failed)}
                </span>
                <span>
                  <small>Success rate</small>
                  {r.success}
                </span>
                <span>
                  <small>Estimate</small>
                  {r.estimate}
                  {r.basis && <em>{r.basis}</em>}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      <div className="report-columns">
        <section className="report-block">
          <h2>Verified financial impact</h2>
          {values.length ? (
            values.map((v) => (
              <p className="report-value" key={v.name + v.currency}>
                {v.name}
                <strong>{v.value}</strong>
              </p>
            ))
          ) : (
            <p>No verified financial results for this period.</p>
          )}
          <Link href="/impact">Explore impact →</Link>
        </section>
        <section className="report-block">
          <h2>Issues</h2>
          <p>
            {report.opened} opened · {report.resolved} resolved
          </p>
          {issues.map((i, index) => (
            <p className="report-record" key={index}>
              {i.title}
              <small>{i.detail}</small>
            </p>
          ))}
        </section>
        <section className="report-block">
          <h2>Improvements delivered</h2>
          {deliveries.length ? (
            deliveries.map((d, index) => (
              <p className="report-record" key={index}>
                {d.name}
                <small>Deployed {d.date}</small>
              </p>
            ))
          ) : (
            <p>No deployments recorded for this period.</p>
          )}
        </section>
      </div>
      <section className="report-next">
        <h2>Suggested next steps</h2>
        <ul>
          {report.recommendations.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>
      <footer>
        <p>
          {period.start} – {period.end} UTC · Generated {report.generated.slice(0, 10)} from currently
          shared records.
        </p>
        <details>
          <summary>How we calculate these results</summary>
          {report.notes.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </details>
      </footer>
    </main>
  );
}
