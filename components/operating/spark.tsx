import type { Flow } from "@/lib/operating/analytics";

export function Spark({ flows, end }: { flows: Flow[]; end?: string }) {
  const days = new Map<string, number>();
  for (const flow of flows)
    for (const d of flow.days) if (d.day) days.set(d.day, (days.get(d.day) ?? 0) + d.runs);
  if (!days.size) return null;
  const today = Date.parse(end ?? new Date().toISOString().slice(0, 10));
  const values = Array.from(
    { length: 14 },
    (_, i) => days.get(new Date(today - (13 - i) * 86400000).toISOString().slice(0, 10)) ?? 0,
  );
  if (!values.some(Boolean)) return null;
  const peak = Math.max(...values);
  const description = values.join(", ") + " daily executions, oldest first";
  return (
    <figure className="op-spark">
      <svg preserveAspectRatio="none" viewBox="0 0 104 24" role="img" aria-label={description}>
        <title>{description}</title>
        <path
          pathLength="1"
          d={values.map((n, i) => (i ? "L" : "M") + (i * 7.8 + 1) + " " + (23 - (21 * n) / peak)).join(" ")}
        />
      </svg>
      <figcaption>14-day volume</figcaption>
    </figure>
  );
}

export function MeasureSpark({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return null;
  const low = Math.min(...values),
    range = Math.max(...values) - low;
  const path = values
    .map(
      (v, i) =>
        (i ? "L" : "M") +
        (2 + (100 * i) / (values.length - 1)) +
        " " +
        (range ? 22 - (20 * (v - low)) / range : 12),
    )
    .join(" ");
  return (
    <figure className="op-spark">
      <svg preserveAspectRatio="none" viewBox="0 0 104 24" role="img" aria-label={label}>
        <title>{label}</title>
        <path pathLength="1" d={path} />
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}
