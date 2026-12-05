import test from "node:test";
import assert from "node:assert/strict";
import { scoreConstraintHypothesis } from "../lib/constraint-intelligence/scoring.ts";
import { synthesizeConstraintCandidates } from "../lib/constraint-intelligence/synthesis.ts";

const signal=(id,overrides={})=>({id,severity:"high",confidence:"high",consecutivePeriods:4,sourceTrusted:true,metricId:id,workflowId:null,...overrides});

test("explainable hypothesis scoring rewards independent persistent evidence",()=>{
  const result=scoreConstraintHypothesis({supportingSignals:[signal("a"),signal("b")],counterevidenceStrengths:[],processConcentration:1,mappingQuality:1,sourceTrust:1,recurrence:1,economicContextPresent:true,unknownCount:0});
  assert.equal(result.confidence,"high");
  assert.ok(result.total>=70);
  assert.equal(result.components.economicRelevance,5);
  assert.match(result.rationale.at(-1),/no loss is inferred/i);
});

test("counterevidence lowers confidence without deleting support",()=>{
  const strong=scoreConstraintHypothesis({supportingSignals:[signal("a"),signal("b")],counterevidenceStrengths:[],processConcentration:1,mappingQuality:1,sourceTrust:1,recurrence:1,economicContextPresent:false,unknownCount:0});
  const challenged=scoreConstraintHypothesis({supportingSignals:[signal("a"),signal("b")],counterevidenceStrengths:[1,0.8],processConcentration:1,mappingQuality:1,sourceTrust:1,recurrence:1,economicContextPresent:false,unknownCount:0});
  assert.ok(challenged.total<strong.total);
  assert.notEqual(challenged.confidence,"high");
  assert.equal(challenged.components.counterevidenceDeduction,18);
});

test("signal count alone cannot create high confidence",()=>{
  const result=scoreConstraintHypothesis({supportingSignals:Array.from({length:8},(_,index)=>signal(`s${index}`,{severity:"medium",confidence:"medium",metricId:"same"})),counterevidenceStrengths:[],processConcentration:.5,mappingQuality:.4,sourceTrust:.5,recurrence:.5,economicContextPresent:false,unknownCount:4});
  assert.notEqual(result.confidence,"high");
  assert.equal(result.components.crossMetricAgreement,0);
});

test("unknowns and untrusted mappings keep incomplete investigations conservative",()=>{
  const result=scoreConstraintHypothesis({supportingSignals:[signal("a",{sourceTrusted:false})],counterevidenceStrengths:[],processConcentration:.4,mappingQuality:.2,sourceTrust:.2,recurrence:0,economicContextPresent:false,unknownCount:6});
  assert.equal(result.confidence,"low");
  assert.ok(result.total<40);
});

const synthesisSignal=(id,overrides={})=>({id,organizationId:"org-a",title:`Signal ${id}`,status:"active",severity:"high",confidence:"high",
  signalType:"metric_deterioration",dimensionName:"Scheduling cycle time",
  consecutivePeriods:4,sourceTrusted:true,metricId:id,workflowId:null,processId:"process-a",processName:"Customer Intake",
  operationalAreaId:"area-a",stepId:"step-scheduling",stepName:"Scheduling Review",systemId:null,systemName:null,
  currentWindowStart:"2026-12-01T00:00:00.000Z",currentWindowEnd:"2026-12-03T00:00:00.000Z",economicContextPresent:false,...overrides});

test("related persistent signals synthesize one non-causal candidate",()=>{
  const candidates=synthesizeConstraintCandidates({signals:[synthesisSignal("response"),synthesisSignal("duration")],counterevidence:[]});
  assert.equal(candidates.length,1);
  assert.equal(candidates[0].stepId,"step-scheduling");
  assert.match(candidates[0].summary,/requires validation and does not establish cause/i);
  assert.equal(candidates[0].supportingSignals.length,2);
  assert.match(candidates[0].unknowns.join(" "),/workload/i);
});

test("normal related evaluations remain visible as counterevidence and lower confidence",()=>{
  const signals=[synthesisSignal("response"),synthesisSignal("duration")];
  const without=synthesizeConstraintCandidates({signals,counterevidence:[]})[0];
  const counterevidence=[{evaluationId:"eval-a",processId:"process-a",entityType:"workflow",entityId:"workflow-a",entityName:"Email Agent",strength:1,rationale:"Email Agent remained normal."}];
  const withCounter=synthesizeConstraintCandidates({signals,counterevidence})[0];
  assert.ok(withCounter.score.total<without.score.total);
  assert.equal(withCounter.counterevidence.length,1);
});

test("insufficient, unmapped, or untrusted evidence does not force diagnosis",()=>{
  assert.equal(synthesizeConstraintCandidates({signals:[synthesisSignal("only")],counterevidence:[]}).length,0);
  assert.equal(synthesizeConstraintCandidates({signals:[synthesisSignal("a",{processId:""}),synthesisSignal("b",{processId:""})],counterevidence:[]}).length,0);
  assert.equal(synthesizeConstraintCandidates({signals:[synthesisSignal("a",{sourceTrusted:false}),synthesisSignal("b",{sourceTrusted:false})],counterevidence:[]}).length,0);
});

test("cluster identity is stable across signal ordering and prevents duplicate candidates",()=>{
  const first=synthesizeConstraintCandidates({signals:[synthesisSignal("a"),synthesisSignal("b")],counterevidence:[]})[0];
  const second=synthesizeConstraintCandidates({signals:[synthesisSignal("b"),synthesisSignal("a")],counterevidence:[]})[0];
  assert.equal(first.clusterKey,second.clusterKey);
  assert.equal(first.clusterKey.length,64);
});

test("same process with different concentrated steps produces distinct clusters",()=>{
  const candidates=synthesizeConstraintCandidates({signals:[
    synthesisSignal("a",{stepId:"step-a",stepName:"Scheduling"}),synthesisSignal("b",{stepId:"step-a",stepName:"Scheduling"}),
    synthesisSignal("c",{stepId:"step-b",stepName:"Qualification"}),synthesisSignal("d",{stepId:"step-b",stepName:"Qualification"}),
  ],counterevidence:[]});
  assert.equal(candidates.length,2);
  assert.notEqual(candidates[0].clusterKey,candidates[1].clusterKey);
});

test("same process and step with different systems produces distinct clusters",()=>{
  const candidates=synthesizeConstraintCandidates({signals:[
    synthesisSignal("a",{systemId:"system-a"}),synthesisSignal("b",{systemId:"system-a"}),
    synthesisSignal("c",{systemId:"system-b"}),synthesisSignal("d",{systemId:"system-b"}),
  ],counterevidence:[]});
  assert.equal(candidates.length,2);
  assert.notEqual(candidates[0].clusterKey,candidates[1].clusterKey);
});

test("unrelated signal dimensions in one process remain separate",()=>{
  const candidates=synthesizeConstraintCandidates({signals:[
    synthesisSignal("a",{dimensionName:"Scheduling duration"}),synthesisSignal("b",{dimensionName:"Queue response time"}),
    synthesisSignal("c",{dimensionName:"CRM duplicate error"}),synthesisSignal("d",{dimensionName:"Qualification defect rate"}),
  ],counterevidence:[]});
  assert.equal(candidates.length,2);
  assert.deepEqual(new Set(candidates.map((candidate)=>candidate.patternDimensions.signalFamily)),new Set(["flow","quality"]));
});

test("repeated reevaluation and a temporarily absent signal preserve pattern lineage",()=>{
  const initial=synthesizeConstraintCandidates({signals:[synthesisSignal("a"),synthesisSignal("b"),synthesisSignal("c")],counterevidence:[]})[0];
  const reevaluated=synthesizeConstraintCandidates({signals:[synthesisSignal("c"),synthesisSignal("a")],counterevidence:[]})[0];
  const reopened=synthesizeConstraintCandidates({signals:[synthesisSignal("b"),synthesisSignal("c")],counterevidence:[]})[0];
  assert.equal(initial.clusterKey,reevaluated.clusterKey);
  assert.equal(initial.clusterKey,reopened.clusterKey);
});

test("signals without overlapping evidence windows are not merged",()=>{
  const old=synthesisSignal("old",{currentWindowStart:"2026-10-01T00:00:00.000Z",currentWindowEnd:"2026-10-02T00:00:00.000Z"});
  const recent=synthesisSignal("recent",{currentWindowStart:"2026-12-01T00:00:00.000Z",currentWindowEnd:"2026-12-02T00:00:00.000Z"});
  assert.equal(synthesizeConstraintCandidates({signals:[old,recent],counterevidence:[]}).length,0);
});
