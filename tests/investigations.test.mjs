import assert from "node:assert/strict";
import test from "node:test";
import { causalConfidence, compareSimplestReliableOptions, evidenceCompleteness, recommendationEligibility } from "../lib/investigations/methodology.ts";

const evidence=(id,overrides={})=>({id,statementType:"observed_fact",role:"supporting",sourceType:"metric",statement:`Fact ${id}`,verificationState:"verified",observedAt:null,createdAt:"2026-12-04T00:00:00Z",...overrides});

test("counterevidence and unknowns conservatively reduce causal confidence",()=>{
  const supported=causalConfidence({supporting:4,counterevidence:0,unknowns:0,independentSources:3,temporalAlignment:true,mappingQuality:"high"});
  const conflicted=causalConfidence({supporting:4,counterevidence:2,unknowns:3,independentSources:3,temporalAlignment:true,mappingQuality:"high"});
  assert.equal(supported,"high");
  assert.notEqual(conflicted,"high");
});

test("evidence completeness remains low when observed facts are sparse",()=>{
  assert.equal(evidenceCompleteness({evidence:[evidence("a")],openQuestions:3,unknowns:4}),"low");
  assert.equal(evidenceCompleteness({evidence:[evidence("a"),evidence("b"),evidence("c"),evidence("d"),evidence("counter",{role:"counterevidence"})],openQuestions:0,unknowns:1}),"high");
});

test("comparison prefers impact first then the lower explicit burden",()=>{
  const ranked=compareSimplestReliableOptions([
    {id:"ai",status:"viable",expectedImpact:"high",evaluations:[{dimension:"implementation_difficulty",rating:"high"},{dimension:"risk",rating:"high"}]},
    {id:"rules",status:"viable",expectedImpact:"high",evaluations:[{dimension:"implementation_difficulty",rating:"medium"},{dimension:"risk",rating:"low"}]},
    {id:"policy",status:"viable",expectedImpact:"medium",evaluations:[{dimension:"implementation_difficulty",rating:"low"}]},
  ]);
  assert.deepEqual(ranked.map((item)=>item.optionId),["rules","ai","policy"]);
});

test("recommendations remain withheld when evidence or measurement is incomplete",()=>{
  const result=recommendationEligibility({optionStatus:"under_review",optionCategory:"workflow_automation",hasRationale:true,hasExpectedOutcome:true,hasSimplestReliableBasis:false,measurementPlanCount:0});
  assert.equal(result.eligible,false);
  assert.deepEqual(result.missing,["reviewed viable intervention","simplest reliable basis","measurement plan"]);
});

test("a reviewed no-action option is a legitimate recommendation without invented measurement",()=>{
  const result=recommendationEligibility({optionStatus:"viable",optionCategory:"no_intervention",hasRationale:true,hasExpectedOutcome:true,hasSimplestReliableBasis:true,measurementPlanCount:0});
  assert.equal(result.eligible,true);
});
