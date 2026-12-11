import Link from "next/link";
import { getConsultantCommand } from "@/lib/data/consultant-command";

export default async function PortfolioPage() {
  const {name,queue,measurements}=await getConsultantCommand();
  const baselineReviews = measurements.filter(m=>m.baseline_value == null && (m.candidate_id || m.n >= m.required_count));
  return <main className="content command-center">
    <header className="command-header"><div><p className="eyebrow">{name}</p><h1>Command center</h1></div><Link href="/clients">Switch client</Link></header>
    <section className="command-workflows"><h2>Operations now</h2>
      <div className="command-attention-list">{measurements.map(m=><Link key={m.id} href="/measurement#measurement-workbench-title">
        <span>{m.workflow_name} · Source {m.source_status ?? "unavailable"}</span><strong>{m.name}</strong>
        <small>{m.n ? `${Number(m.median_value).toLocaleString("en-US")} ${m.unit} median across the latest ${m.n} representative measurements` : "Awaiting the first representative measurement"}</small>
        <small>{m.baseline_value != null ? `Verified baseline · ${m.baseline_value} ${m.unit}` : m.candidate_id ? "Baseline awaiting review" : m.n >= m.required_count ? "Sample threshold reached · Review baseline evidence" : `Establishing baseline · ${m.n} of ${m.required_count} samples`}</small>
        {m.last_measured_at && <time dateTime={m.last_measured_at}>Last measured {new Date(m.last_measured_at).toUTCString()}</time>}
      </Link>)}</div>{!measurements.length && <p>No active strict workflow measurements.</p>}
      <Link href="/internal/workflows">Open workflow monitoring →</Link></section>
    <section className="command-attention"><h2>Consultant work queue</h2>
      <div className="command-attention-list">{queue.map(item=><Link key={item.href} href={item.href}><strong>{item.label}</strong><small>{item.count} open</small></Link>)}</div>
      {baselineReviews.map(m=><Link className="text-link" key={m.id} href="/measurement#measurement-workbench-title">Consulting work · Review baseline evidence for {m.name}</Link>)}
      {!baselineReviews.length && !queue.length && <p>No open incidents, source problems or intelligence reviews in this queue.</p>}</section>
    <section className="command-value-decision"><div><h2>Measured impact</h2><Link href="/internal/value-realization">Review realized value and supporting evidence →</Link></div><div><h2>Current work</h2><Link href="/internal/implementations">Review implementation milestones →</Link></div></section>
  </main>;
}
