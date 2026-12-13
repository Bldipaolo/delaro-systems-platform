import Link from "next/link";
import { getConsultantCommand } from "@/lib/data/consultant-command";
import { clientState, compareRecords, sectionCount, type ActionRecord } from "@/lib/portfolio/action-center";
import { openClientRecord } from "../actions";
import "../portfolio.css";

type PortfolioRow = ActionRecord & { clientId: string; clientName: string };

function Records({ rows, activeId, empty }: { rows: PortfolioRow[]; activeId: string; empty: string }) {
  if (!rows.length) return <p className="portfolio-empty">{empty}</p>;
  return <ul className="portfolio-records">{rows.map(row => <li key={[row.clientId,row.kind,row.record_id].join("/")}>
    <div><small>{row.clientName}{row.severity && ` · ${row.severity} severity`}</small>
      <h3>{row.title}</h3><strong>{row.subject}</strong><p>{row.reason}</p>
      {row.changed_at && <small>{row.kind==="baseline"?"Last measured":"Updated"} <time dateTime={row.changed_at}>{new Date(row.changed_at).toUTCString()}</time></small>}</div>
    {row.clientId===activeId ? <Link href={row.href} aria-label={`${row.title} · ${row.subject}`}>Open →</Link>
      : <form action={openClientRecord.bind(null,row.clientId,row.href)}><button aria-label={`${row.title} · ${row.clientName}`}>Open →</button></form>}
  </li>)}</ul>;
}

export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{client?:string;type?:string;severity?:string}> }) {
  const [{ clients, activeId, demo }, filters] = await Promise.all([getConsultantCommand(),searchParams]);
  const visible = clients.filter(c => !filters.client || c.id===filters.client);
  const rows = visible.flatMap(c => c.records.map(r => ({ ...r, clientId:c.id,clientName:c.name }))).sort(compareRecords);
  const actions = rows.filter(r => r.section==="action");
  const filtered = actions.filter(r => (!filters.type || r.kind===filters.type) && (!filters.severity || r.severity===filters.severity));
  const types = new Map(actions.map(r => [r.kind,r.title]));
  const pipeline = rows.filter(r => ["investigation","recommendation","implementation","comparison"].includes(r.kind));
  return <main className="content command-center portfolio-console">
    <header className="command-header"><div><p className="eyebrow">{demo?"Demo workspace":"Internal workspace"}</p><h1>Consultant Action Center</h1></div></header>
    <form className="portfolio-filter" method="get"><label>Client<select name="client" defaultValue={filters.client ?? ""}><option value="">All clients</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Action type<select name="type" defaultValue={filters.type ?? ""}><option value="">All actions</option>{[...types].map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Severity<select name="severity" defaultValue={filters.severity ?? ""}><option value="">All severities</option>{["critical","high","medium","low"].map(v=><option key={v}>{v}</option>)}</select></label>
      <button>Apply filters</button></form>
    <section><h2>Requires action</h2><Records rows={filtered} activeId={activeId} empty={actions.length?"No actions match these filters.":"No actions require Delaro review right now."}/></section>
    <section><h2>Operations</h2>{visible.map(c=>{
      const count=sectionCount(c.records,"action");
      const breakdown = new Map(c.records.filter(r=>r.section==="action").map(r=>[r.kind, r]));
      const summary = [...breakdown.values()].map(r=>`${r.title} (${r.total})`).join(" · ");
      return <div className="portfolio-client" key={c.id}><h3>{c.name}</h3><p>{clientState(c.records)} · {count ? `${count} action${count===1?"":"s"}` : "No action required"}</p>
        {summary && <p>{summary}</p>}
        <Records rows={rows.filter(r=>r.clientId===c.id && r.kind==="workflow")} activeId={activeId} empty="No workflows registered for monitoring."/></div>;
    })}{!visible.length && <p>No client workspaces in this selection.</p>}</section>
    <section><h2>Improvement pipeline</h2><Records rows={pipeline} activeId={activeId} empty="No investigations, recommendations, implementations or post-change reviews in progress."/></section>
    <section><h2>Measured outcomes</h2><Records rows={rows.filter(r=>r.section==="outcome")} activeId={activeId} empty="No supported operational improvement or realized value to report."/></section>
    {rows.some(r=>r.total>30) && <p>Showing the highest-priority 30 records per client and category. Client action counts include all matches.</p>}
  </main>;
}
