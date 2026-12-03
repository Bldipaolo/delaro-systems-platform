import Link from "next/link";

export function IntelligenceSubnav({ current }: { current: "signals" | "constraints" }) {
  return <nav className="intelligence-subnav" aria-label="Intelligence workspace">
    <Link href="/internal/intelligence" aria-current={current === "signals" ? "page" : undefined}>Operational signals</Link>
    <Link href="/internal/intelligence/constraints" aria-current={current === "constraints" ? "page" : undefined}>Constraint hypotheses</Link>
  </nav>;
}
