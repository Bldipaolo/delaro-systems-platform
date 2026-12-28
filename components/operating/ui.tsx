import Link from "next/link";
import { ReviewIcon, OperationsIcon } from "@/components/layout/icons";
import { Reading } from "./reading";
import { offsetDay } from "@/lib/operating/dashboard";

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="dash-head">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}
export function PeriodSelector({
  range,
  end,
  params = {},
  monthly = false,
  documentNavigation = false,
}: {
  range: number;
  end: string;
  params?: Record<string, string | undefined>;
  monthly?: boolean;
  documentNavigation?: boolean;
}) {
  const key = monthly ? "months" : "range";
  const start = new Date(end);
  if (monthly) start.setUTCMonth(start.getUTCMonth() - range + 1, 1);
  const date = (d: string) =>
    new Date(d).toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: "short",
      year: "numeric",
      day: monthly ? undefined : "numeric",
    });
  const options = monthly ? [3, 6, 12, 0] : [7, 30, 90];
  return (
    <nav className="dash-range" aria-label={monthly ? "Impact period" : "Execution period"}>
      <div className="op-toggle">
        {options.map((n) => {
          const query = new URLSearchParams();
          for (const [k, v] of Object.entries(params))
            if (typeof v === "string" && k !== "page") query.set(k, v);
          query.set(key, String(n));
          const href = "?" + query;
          const current = range === n ? "true" : undefined;
          const label = n ? n + (monthly ? "M" : "D") : "All time";
          // Overview switches between two server-rendered views on one route.
          return documentNavigation ? (
            <a key={n} href={href} aria-current={current}>{label}</a>
          ) : (
            <Link key={n} href={href} prefetch={false} scroll={false} aria-current={current}>
              {label}
            </Link>
          );
        })}
      </div>
      <span>
        <ReviewIcon size={16} />
        {range
          ? date(monthly ? start.toISOString() : offsetDay(end, 1 - range)) + " – " + date(end)
          : "All recorded periods"}
      </span>
    </nav>
  );
}
export function MetricCard({
  label,
  value,
  note,
  children,
}: {
  label: string;
  value: string;
  note?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="dash-metric">
      <dt>{label}</dt>
      <dd data-long={value.length > 11} data-pending={value === "Pending"}>
        <Reading value={value} />
      </dd>
      {note && <small>{note}</small>}
      {children}
    </div>
  );
}
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="dash-empty">
      <p>{children}</p>
    </div>
  );
}
export function Badge({ state, children }: { state: string; children: React.ReactNode }) {
  return (
    <span className="dash-badge" data-tone={state}>
      {children}
    </span>
  );
}
export function FlowIcon({ name }: { name: string }) {
  return (
    <span className="dash-icon" aria-hidden="true">
      {/mail|inbox/i.test(name) ? (
        <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.4">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m2 6 10 7 10-7" />
        </svg>
      ) : (
        <OperationsIcon size={21} />
      )}
    </span>
  );
}
export const sliceColor = (i: number) =>
  ["var(--op-accent)", "var(--op-good)", "var(--op-neutral)", "#61acb7", "#a3bdb2"][i % 5];
export function Ring({
  parts,
  children,
  composition = false,
}: {
  composition?: boolean;
  parts: number[];
  children: React.ReactNode;
}) {
  const total = parts.reduce((n, v) => n + v, 0);
  let offset = 0;
  return (
    <div className="dash-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" />
        {total > 0 &&
          parts.map((p, i) => {
            const arc = (100 * p) / total,
              pos = offset;
            offset += arc;
            return (
              <circle
                key={i}
                style={composition ? ({ "--slice": sliceColor(i) } as React.CSSProperties) : undefined}
                cx="50"
                cy="50"
                r="44"
                pathLength="100"
                strokeDasharray={arc + " 100"}
                strokeDashoffset={-pos}
              />
            );
          })}
      </svg>
      <strong>{children}</strong>
    </div>
  );
}
