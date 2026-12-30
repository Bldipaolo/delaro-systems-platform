import {PageHeader,Badge} from "@/components/operating/ui";
import Link from "next/link";
import type { InternalOperationalEvent, OperationalActivity, OperationalEvent, OperationalException } from "@/lib/operational-events/types";
import type {Report,ReportFilters} from "@/lib/data/report-feed";
import {executionStatuses} from "@/lib/workflow-observability/types";
import { durationLabel, statusLabel } from "@/lib/workflow-observability/types";
import type { IncidentSummary } from "@/lib/incidents/types";
import { IncidentOverview } from "@/components/incidents/incident-views";

const severityLabel = { info: "Update", warning: "Review", critical: "Important" };
const exceptionLabel = { open: "Open", investigating: "Being investigated", awaiting_client: "Waiting for your input", resolved: "Resolved", dismissed: "Dismissed" };
const eventStatusLabel = { recorded: "Recorded", needs_attention: "Needs attention", resolved: "Resolved" };

function occurredAt(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" }).format(new Date(value));
}

function ExceptionRow({ item }: { item: OperationalException }) {
  return <article className="activity-exception-row">
    <div className="activity-row-top"><span className={`activity-severity severity-${item.severity}`}>{severityLabel[item.severity]}</span><span>{exceptionLabel[item.status]}</span></div>
    <h3>{item.title}</h3><p>{item.summary}</p>
    <div className="activity-row-meta"><time dateTime={item.occurredAt}>{occurredAt(item.occurredAt)}</time></div>
  </article>;
}

function EventRow({ item }: { item: OperationalEvent }) {
  return <article className="activity-event-row">
    <div className="activity-event-time"><time dateTime={item.occurredAt}>{occurredAt(item.occurredAt)}</time></div>
    <div className="activity-event-body"><div className="activity-row-top"><span className={`activity-severity severity-${item.severity}`}>{severityLabel[item.severity]}</span><span>{eventStatusLabel[item.status]}</span></div><p>{item.summary}</p><small>{item.systemName ?? item.source}{item.systemName && item.source !== item.systemName ? ` · ${item.source}` : ""}{item.incidentId&&<> · <Link href={`/incidents/${item.incidentId}`}>Open incident</Link></>}</small></div>
  </article>;
}

export function ActivityWorkspace({ activity, workflows, incidents, reports, filters }: { activity: OperationalActivity | null; workflows: {id:string;name:string}[]; incidents: IncidentSummary[]; reports:Report[];filters:ReportFilters }) {
  const selected = workflows.find(f => f.id === filters.workflow);
  const hasDuration = reports.some(r => r.duration != null);
  const done=reports.filter(r=>r.status==="successful").length,failed=reports.filter(r=>r.status==="failed").length;
  return <main className="dash activity-page">
    <PageHeader title="Activity" description={selected?.name ?? "Workflow runs, updates and issues."}>
      {activity?.demo && <span>Illustrative demo examples</span>}
    </PageHeader>
    <section className="activity-section panel" aria-labelledby="activity-workflow-title">
      <div className="section-heading">
        <h2 id="activity-workflow-title">Workflow runs</h2>
        <Link href={selected ? "/workflows/" + selected.id : "/workflows"} className="text-link">
          {selected ? "View workflow" : "View workflows"} →
        </Link>
      </div>
      <form className="dash-controls" action="/activity#activity-workflow-title">
        {workflows.length > 1 || selected ? <label>Workflow<select name="workflow" defaultValue={filters.workflow}><option value="">All workflows</option>{workflows.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label> : null}
        <label>Status<select name="status" defaultValue={filters.status}><option value="">All statuses</option>{executionStatuses.map(s=><option key={s} value={s}>{statusLabel(s)}</option>)}</select></label>
        <label>Period<select name="period" defaultValue={filters.day??filters.period??"30"}>{filters.day&&<option value={filters.day}>{filters.day} UTC</option>}<option value="1">Past 24 hours</option><option value="7">Past 7 days</option><option value="30">Past 30 days</option></select></label>
        <button className="outline">Apply</button></form>
      {filters.day && <p>Selected UTC date · {filters.day} <Link href={selected ? "/activity?workflow=" + selected.id : "/activity"}>Clear date →</Link></p>}
      {reports.length ? <>
        <p className="activity-section-intro">
          {reports.length === 30 ? "Latest " : ""}{reports.length} {reports.length === 1 ? "run" : "runs"}
          {!filters.status && <> · {done} successful · {failed} failed</>}
        </p>
        <div className="dash-timeline" data-duration={hasDuration}>
          {reports.map(r => (
            <Link key={r.id} data-tone={r.status} href={`/workflows/${r.workflowId}/executions/${r.id}`}>
              <time dateTime={r.date}>{occurredAt(r.date)}</time>
              <strong>{r.name}</strong>
              {hasDuration && <span>{r.duration != null ? durationLabel(r.duration) : "—"}</span>}
              <Badge state={r.status}>{statusLabel(r.status)}</Badge>
              <span className="run-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </> : <p className="activity-empty">No runs match these filters.</p>}
    </section>
    <IncidentOverview incidents={incidents}/>
    {activity && activity.exceptions.length > 0 && (
      <section className="activity-section panel" aria-labelledby="activity-attention-title">
        <h2 id="activity-attention-title">Requires attention</h2>
        <div className="activity-exception-list">{activity.exceptions.map(item => <ExceptionRow key={item.id} item={item}/>)}</div>
      </section>
    )}
    {activity && activity.events.length > 0 && (
      <section className="activity-section panel" aria-labelledby="activity-recent-title">
        <h2 id="activity-recent-title">Operational updates</h2>
        <div className="activity-event-list">{activity.events.map(item => <EventRow key={item.id} item={item}/>)}</div>
      </section>
    )}
  </main>;
}

export function ActivityHomePreview({ activity }: { activity: OperationalActivity }) {
  return <section className="activity-home" aria-labelledby="home-activity-title"><div className="section-heading"><div><h2 id="home-activity-title">Operational activity</h2><p className="activity-section-intro">What changed across the work.</p></div><Link href="/activity" className="text-link">View activity →</Link></div>
    {activity.exceptions.length > 0 && <p className="activity-home-alert">{activity.exceptions.length} open {activity.exceptions.length === 1 ? "issue" : "issues"} need attention <Link href="/activity">Review →</Link></p>}
    {activity.events.length ? <div className="activity-event-list">{activity.events.slice(0, 3).map((item) => <EventRow key={item.id} item={item}/>)}</div> : <p className="activity-empty">No operational activity has been shared yet.</p>}
  </section>;
}

export function InternalActivityView({ activity, technicalEvents }: { activity: OperationalActivity; technicalEvents: InternalOperationalEvent[] }) {
  return <main className="content activity-page internal-content"><section className="page-intro compact"><div><p className="eyebrow">Delaro internal</p><h1>Operational activity</h1><p className="intro-copy">Inspect source references and diagnostics behind each operational update. Only published summaries appear in the client workspace.</p></div></section>
    <section className="activity-section" aria-labelledby="internal-attention-title"><div className="section-heading"><h2 id="internal-attention-title">Open exceptions</h2></div>{activity.exceptions.length ? <div className="activity-exception-list">{activity.exceptions.map((item) => <ExceptionRow key={item.id} item={item}/>)}</div> : <p className="activity-empty">No open exceptions recorded.</p>}</section>
    <section className="activity-section" aria-labelledby="internal-events-title"><div className="section-heading"><h2 id="internal-events-title">Event record</h2></div>{technicalEvents.length ? <div className="activity-event-list">{technicalEvents.map((item) => <article key={item.id} className="activity-technical-row"><EventRow item={item}/><details><summary>Technical details</summary><dl><div><dt>Event type</dt><dd>{item.eventType}</dd></div><div><dt>Source reference</dt><dd>{item.sourceReference ?? "Not recorded"}</dd></div><div><dt>Details</dt><dd>{item.technicalDetails ?? "Not recorded"}</dd></div></dl><pre>{JSON.stringify(item.metadata, null, 2)}</pre></details></article>)}</div> : <p className="activity-empty">No events recorded.</p>}</section>
  </main>;
}
