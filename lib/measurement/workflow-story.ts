import { summarizeBaseline } from "./baseline.ts";

type Sample = { measured_at:string; measured_value:number; workflow_version:string|null };
type Reference = { value:number; period_end:string; workflow_versions:string[]; statistic_used:string|null };

export function workflowComparison(samples: Sample[], baseline: Reference|null, direction:string, deployed:string|null) {
  if (!baseline?.period_end) return null;
  // Date-only boundaries include the whole UTC day on which the period ended.
  const cutoff = [baseline.period_end,deployed ?? ""].sort().at(-1)!;
  const window = samples.filter(s=>s.measured_at.slice(0,10)>cutoff.slice(0,10))
    .sort((a,b)=>b.measured_at.localeCompare(a.measured_at)).slice(0,10);
  if (window.length<2) return {message:"Collecting comparable observations after the baseline period."};
  if (baseline.workflow_versions.length !== 1 || window.some(s=>s.workflow_version!==baseline.workflow_versions[0]))
    return {message:"Review the baseline across workflow versions."};
  const median=summarizeBaseline(window.map(s=>s.measured_value))?.median;
  if (median == null || baseline.statistic_used!=="median") return {message:"A comparable baseline statistic is required."};
  const percent=baseline.value===0 ? null : 100*(median-baseline.value)/Math.abs(baseline.value);
  const favorable=percent==null || direction==="target" ? null : (direction==="increase" ? percent : -percent);
  return {median,count:window.length,percent,favorable};
}
