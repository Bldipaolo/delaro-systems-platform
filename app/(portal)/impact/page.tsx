import { PageHeader, PeriodSelector } from "@/components/operating/ui";
import { byMonth } from "@/lib/operating/dashboard";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ImpactFigures } from "@/components/operating/impact";
import { clientAnalytics } from "@/lib/data/workspace-analytics";
import { illustrativeImpact } from "@/lib/operating/illustrative-impact";

export default async function ImpactPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; view?: string; months?: string }>;
}) {
  const { id, view, months } = await searchParams;
  if (id) redirect("/impact/records?id=" + encodeURIComponent(id));
  const example = view === "example";
  const data = example ? illustrativeImpact : await clientAnalytics();
  const count = months === "3" || months === "6" || months === "12" ? Number(months) : 0;
  return (
    <main className="dash">
      <PageHeader
        title={example ? "Example impact" : "Impact"}
        description={data.flows.some(f=>f.estimate?.automatic)?"Workflow value updates automatically as qualifying work is recorded.":"Measured operational and financial results from Delaro systems."}
      >
        <PeriodSelector monthly range={count} end={data.month} params={{ view }} />
      </PageHeader>
      {example && (
        <p className="impact-example-note">
          <strong>Illustrative data · January–June 2026</strong>
          <br />
          Three fictional workflows show how labor hours translate into financial impact at an assumed $50 per
          hour.
        </p>
      )}
      <ImpactFigures key={count} data={byMonth(data, count)} months={count} source={data} example={example} />
      <nav className="op-links">
        {!example && (
          <Link href="/impact/records">Operational measures, estimates and supporting evidence →</Link>
        )}
        <Link href={example ? "/impact" : "/impact?view=example"}>
          {example ? "Back to workspace results" : "Preview with example data"} →
        </Link>
      </nav>
    </main>
  );
}
