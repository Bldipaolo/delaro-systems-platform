import test from "node:test";
import assert from "node:assert/strict";
import { scoreConstraintHypothesis } from "../lib/constraint-intelligence/scoring.ts";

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
