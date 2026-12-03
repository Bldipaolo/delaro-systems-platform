import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  evaluateMetricDeviation, evaluateSourceHealth, evaluateTargetBreach, evaluateWorkflowDuration,
  evaluateWorkflowFailureRate, operationalSignalIdentity, severityFromEvidence, transitionSignal,
} from "../lib/operational-intelligence/detection.ts";
import { interquartileRange, median, medianAbsoluteDeviation, percentile } from "../lib/operational-intelligence/statistics.ts";
import { signalDate, signalMoney, signalValue } from "../components/intelligence/signal-format.ts";

const now = new Date("2026-11-26T12:00:00.000Z");
const minutesAgo = (minutes) => new Date(now.getTime() - minutes * 60_000).toISOString();
const rule = { currentWindowMinutes: 3*24*60, referenceWindowMinutes: 30*24*60,
  minimumCurrentSamples: 3, minimumReferenceSamples: 7, minimumConsecutivePeriods: 2,
  persistenceMode:"consecutive_breaches", minimumPersistenceMinutes:null,
  deviationThresholdPct: 30, recoveryThresholdPct: 15, importance: 3 };

function metricPoints(current, referenceValue=10) {
  const reference = Array.from({length:7},(_,index)=>({value:referenceValue,observedAt:minutesAgo((index+5)*24*60)}));
  const recent = current.map((value,index)=>({value,observedAt:minutesAgo((current.length-1-index)*60)}));
  return [...reference,...recent];
}

test("robust statistics resist one extreme record", () => {
  const values = [10,10,11,11,12,12,500];
  assert.equal(median(values),11);
  assert.equal(percentile(values,.5),11);
  assert.equal(medianAbsoluteDeviation(values),1);
  assert.equal(interquartileRange(values),1.5);
});

test("metric deterioration respects desired direction and rolling median", () => {
  const reference = [10,11,10,12,11,10,12].map((value,index)=>({value,observedAt:minutesAgo((index+5)*24*60),aggregation:"daily median"}));
  const current = [16,17,18].map((value,index)=>({value,observedAt:minutesAgo((2-index)*24*60),aggregation:"daily median"}));
  const result = evaluateMetricDeviation({points:[...reference,...current],rule,direction:"decrease",sourceHealth:"healthy",now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.currentValue,17);
  assert.equal(result.referenceValue,11);
  assert.ok((result.percentageDeviation ?? 0)>50);
  assert.equal(result.evidence.statistic,"median");
});

test("metric movement in the desired direction is normal", () => {
  const reference = [20,21,22,20,21,22,20].map((value,index)=>({value,observedAt:minutesAgo((index+5)*24*60)}));
  const current = [15,14,13].map((value,index)=>({value,observedAt:minutesAgo((2-index)*24*60)}));
  assert.equal(evaluateMetricDeviation({points:[...reference,...current],rule,direction:"decrease",now}).outcome,"normal");
});

test("sustained deterioration plateau counts observations beyond the reference threshold", () => {
  const result = evaluateMetricDeviation({points:metricPoints([17,17,16.5,17.2]),rule:{...rule,minimumCurrentSamples:4},direction:"decrease",now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.consecutivePeriods,4);
  assert.equal(result.evidence.persistenceMode,"consecutive_breaches");
});

test("worsening followed by stable deterioration remains persistent", () => {
  const result = evaluateMetricDeviation({points:metricPoints([14,18,18,17.8]),rule:{...rule,minimumCurrentSamples:4,minimumConsecutivePeriods:3},direction:"decrease",now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.consecutivePeriods,4);
});

test("temporary breach followed by recovery resets persistence", () => {
  const result = evaluateMetricDeviation({points:metricPoints([17,17,10]),rule,direction:"decrease",now});
  assert.equal(result.outcome,"normal");
  assert.equal(result.consecutivePeriods,0);
});

test("alternating breach and recovery requires a new consecutive run", () => {
  const result = evaluateMetricDeviation({points:metricPoints([17,10,17]),rule,direction:"decrease",now});
  assert.equal(result.outcome,"normal");
  assert.equal(result.reasonCode,"persistence_pending");
  assert.equal(result.consecutivePeriods,1);
});

test("persistence respects increase-is-better direction", () => {
  const result = evaluateMetricDeviation({points:metricPoints([7,7,7]),rule,direction:"increase",now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.consecutivePeriods,3);
});

test("threshold boundary is inclusive", () => {
  const result = evaluateMetricDeviation({points:metricPoints([13,13,13]),rule,direction:"decrease",now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.consecutivePeriods,3);
});

test("insufficient and incompatible data never create a signal", () => {
  const tooSmall = evaluateMetricDeviation({points:[{value:12,observedAt:minutesAgo(30)}],rule,direction:"decrease",now});
  assert.equal(tooSmall.outcome,"insufficient_data");
  const mixed = evaluateMetricDeviation({points:[{value:1,observedAt:minutesAgo(1),aggregation:"sum"},{value:2,observedAt:minutesAgo(2),aggregation:"median"}],rule,direction:"decrease",now});
  assert.equal(mixed.reasonCode,"incompatible_aggregation");
});

test("stale source health suppresses business deterioration", () => {
  const points = Array.from({length:12},(_,index)=>({value:index<7?10:20,observedAt:minutesAgo((12-index)*24*60)}));
  const result = evaluateMetricDeviation({points,rule,direction:"decrease",sourceHealth:"stale",now});
  assert.equal(result.outcome,"suppressed");
  assert.equal(result.reasonCode,"source_stale");
});

test("explicit target breaches remain distinct from rolling anomalies", () => {
  const result = evaluateTargetBreach({points:[{value:21,observedAt:minutesAgo(1)}],target:15,direction:"decrease",sourceHealth:"healthy",now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.reasonCode,"target_breached");
  assert.equal(result.referenceValue,15);
});

test("workflow failure rate compares compatible terminal windows", () => {
  const reference = Array.from({length:10},(_,index)=>({status:index===0?"failed":"successful",observedAt:minutesAgo((index+5)*24*60)}));
  const current = ["failed","failed","successful","failed","successful"].map((status,index)=>({status,observedAt:minutesAgo((4-index)*60)}));
  const result = evaluateWorkflowFailureRate({executions:[...reference,...current],rule:{...rule,minimumCurrentSamples:5,deviationThresholdPct:20,minimumConsecutivePeriods:1,persistenceMode:"consecutive_evaluations"},now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.currentValue,60);
  assert.equal(result.referenceValue,10);
});

test("workflow duration uses successful median runtime", () => {
  const reference = Array.from({length:8},(_,index)=>({status:"successful",durationMs:3000+(index%2)*100,observedAt:minutesAgo((index+5)*24*60)}));
  const current = Array.from({length:4},(_,index)=>({status:"successful",durationMs:7000+index*100,observedAt:minutesAgo((3-index)*60)}));
  const result = evaluateWorkflowDuration({executions:[...reference,...current],rule:{...rule,minimumCurrentSamples:4,minimumConsecutivePeriods:1,persistenceMode:"consecutive_evaluations"},now});
  assert.equal(result.outcome,"triggered");
  assert.ok((result.percentageDeviation ?? 0)>100);
});

test("consecutive evaluation persistence is explicit for workflow rates", () => {
  const reference = Array.from({length:10},(_,index)=>({status:index===0?"failed":"successful",observedAt:minutesAgo((index+5)*24*60)}));
  const current = ["failed","failed","successful","failed","successful"].map((status,index)=>({status,observedAt:minutesAgo((4-index)*60)}));
  const evaluationRule={...rule,minimumCurrentSamples:5,deviationThresholdPct:20,minimumConsecutivePeriods:2,persistenceMode:"consecutive_evaluations"};
  const first=evaluateWorkflowFailureRate({executions:[...reference,...current],rule:evaluationRule,now});
  assert.equal(first.outcome,"normal");
  assert.equal(first.reasonCode,"persistence_pending");
  assert.equal(first.consecutivePeriods,1);
  const second=evaluateWorkflowFailureRate({executions:[...reference,...current],rule:evaluationRule,persistence:{previousCount:first.consecutivePeriods},now});
  assert.equal(second.outcome,"triggered");
  assert.equal(second.consecutivePeriods,2);
});

test("immediate persistence triggers on the first material workflow breach", () => {
  const reference = Array.from({length:10},(_,index)=>({status:"successful",observedAt:minutesAgo((index+5)*24*60)}));
  const current = Array.from({length:5},(_,index)=>({status:"failed",observedAt:minutesAgo((4-index)*60)}));
  const result=evaluateWorkflowFailureRate({executions:[...reference,...current],rule:{...rule,minimumCurrentSamples:5,minimumConsecutivePeriods:1,persistenceMode:"immediate",deviationThresholdPct:20},now});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.consecutivePeriods,1);
});

test("sustained duration waits for the configured elapsed time", () => {
  const points=metricPoints([17,17,17]);
  const durationRule={...rule,persistenceMode:"sustained_duration",minimumConsecutivePeriods:1,minimumPersistenceMinutes:60};
  const pending=evaluateMetricDeviation({points,rule:durationRule,direction:"decrease",persistence:{breachStartedAt:minutesAgo(30),previousCount:1},now});
  assert.equal(pending.outcome,"normal");
  assert.equal(pending.reasonCode,"persistence_pending");
  const triggered=evaluateMetricDeviation({points,rule:durationRule,direction:"decrease",persistence:{breachStartedAt:minutesAgo(90),previousCount:1},now});
  assert.equal(triggered.outcome,"triggered");
  assert.equal(triggered.evidence.persistenceDurationMinutes,90);
});

test("source health creates infrastructure signals without inferring business loss", () => {
  const result = evaluateSourceHealth({status:"degraded",consecutiveFailures:3,staleMinutes:120});
  assert.equal(result.outcome,"triggered");
  assert.equal(result.severity,"medium");
  assert.equal(result.evidence.sourceHealth,"degraded");
});

test("severity requires magnitude, persistence, and importance for critical", () => {
  assert.equal(severityFromEvidence({deviationPct:35,thresholdPct:30,consecutivePeriods:1,importance:3}),"low");
  assert.equal(severityFromEvidence({deviationPct:150,thresholdPct:30,consecutivePeriods:4,importance:5,customerFacingImpact:true}),"critical");
});

test("signal identity is deterministic and tenant-specific", () => {
  const first=operationalSignalIdentity("org-a","rule","entity","metric_deterioration");
  assert.equal(first,operationalSignalIdentity("org-a","rule","entity","metric_deterioration"));
  assert.notEqual(first,operationalSignalIdentity("org-b","rule","entity","metric_deterioration"));
  assert.match(first,/^[0-9a-f]{64}$/);
});

test("hysteresis monitors one recovery pass before resolving", () => {
  const monitoring=transitionSignal({existingStatus:"active",outcome:"normal",recoveryPasses:0});
  assert.equal(monitoring.status,"monitoring");
  const resolved=transitionSignal({existingStatus:"monitoring",outcome:"normal",recoveryPasses:1});
  assert.equal(resolved.status,"resolved");
  const reopened=transitionSignal({existingStatus:"resolved",outcome:"triggered",recoveryPasses:2});
  assert.equal(reopened.status,"active");
  assert.equal(reopened.event,"reopened");
});

test("signal formatting preserves units, missing values, and dates", () => {
  assert.equal(signalValue(17.8,"min"),"17.8 min");
  assert.equal(signalValue(56.1,"%"),"56.1%");
  assert.equal(signalValue(null,"USD"),"Not available");
  assert.equal(signalMoney(127420,"USD"),"$127,420");
  assert.equal(signalMoney(null,"USD"),"Verified value pending");
  assert.equal(signalDate("2026-11-26T12:00:00.000Z"),"Nov 26, 2026");
});

test("client attention keeps empty and illustrative states explicit", async () => {
  const source = await readFile(new URL("../components/intelligence/client-attention.tsx", import.meta.url),"utf8");
  assert.match(source,/No published signals need attention/);
  assert.match(source,/Illustrative demo signals/);
  assert.match(source,/Detection does not imply diagnosis|not production findings/i);
});

test("intelligence layouts retain mobile alternatives", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url),"utf8");
  assert.match(css,/@media \(max-width: 760px\)[\s\S]*\.signal-comparison[\s\S]*grid-template-columns: 1fr/);
  assert.match(css,/@media \(max-width: 520px\)[\s\S]*\.signal-filters[\s\S]*grid-template-columns: 1fr/);
  assert.match(css,/\.attention-signal-list > a \{ min-height: 122px/);
});
