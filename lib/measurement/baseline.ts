export type BaselineSummary = {
  count: number;
  minimum: number;
  maximum: number;
  median: number;
  p75: number;
  p90: number;
  iqr: number;
  mad: number;
};

function percentile(sorted: number[], fraction: number) {
  if (sorted.length === 1) return sorted[0];
  const index = (sorted.length - 1) * fraction;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}

/** Robust descriptive statistics only; this does not decide or verify a baseline. */
export function summarizeBaseline(values: number[]): BaselineSummary | null {
  const sorted = values.filter(Number.isFinite).toSorted((a, b) => a - b);
  if (!sorted.length) return null;
  const median = percentile(sorted, 0.5);
  const deviations = sorted.map((value) => Math.abs(value - median)).toSorted((a, b) => a - b);
  return {
    count: sorted.length,
    minimum: sorted[0],
    maximum: sorted.at(-1)!,
    median,
    p75: percentile(sorted, 0.75),
    p90: percentile(sorted, 0.9),
    iqr: percentile(sorted, 0.75) - percentile(sorted, 0.25),
    mad: percentile(deviations, 0.5),
  };
}
