import assert from "node:assert/strict";
import test from "node:test";
import { causalConfidence, compareSimplestReliableOptions, evidenceCompleteness, recommendationEligibility, tradeoffCompleteness } from "../lib/investigations/methodology.ts";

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

const completeEvaluations=(overrides={})=>Object.entries({implementation_difficulty:"medium",organizational_complexity:"medium",risk:"low",time_to_value:"medium",maintainability:"low",...overrides}).map(([dimension,rating])=>({dimension,rating}));

test("fully reviewed options outrank partially reviewed options",()=>{
  const ranked=compareSimplestReliableOptions([
    {id:"partial",status:"viable",expectedImpact:"high",evaluations:[{dimension:"implementation_difficulty",rating:"low"}]},
    {id:"rules",status:"viable",expectedImpact:"high",evaluations:completeEvaluations()},
    {id:"policy",status:"viable",expectedImpact:"medium",evaluations:completeEvaluations({implementation_difficulty:"low",organizational_complexity:"low"})},
  ]);
  assert.deepEqual(ranked.map((item)=>item.optionId),["rules","policy","partial"]);
  assert.equal(ranked[2].comparisonStatus,"incomplete");
  assert.equal(ranked[2].burden,null);
});

test("missing and unknown dimensions never become zero burden",()=>{
  const missing=tradeoffCompleteness({expectedImpact:"high",evaluations:[{dimension:"risk",rating:"low"}]});
  const unknown=tradeoffCompleteness({expectedImpact:"high",evaluations:completeEvaluations({maintainability:"unknown"})});
  assert.equal(missing.complete,false);
  assert.ok(missing.missingDimensions.includes("maintainability"));
  assert.equal(unknown.complete,false);
  assert.deepEqual(unknown.missingDimensions,["maintainability"]);
});

test("recommendations remain withheld when evidence or measurement is incomplete",()=>{
  const result=recommendationEligibility({optionStatus:"under_review",optionCategory:"workflow_automation",comparisonComplete:false,hasRationale:true,hasExpectedOutcome:true,hasSimplestReliableBasis:false,measurementPlanCount:0});
  assert.equal(result.eligible,false);
  assert.deepEqual(result.missing,["reviewed viable intervention","complete tradeoff review","simplest reliable basis","measurement plan"]);
});

test("a no-action option still needs complete review but not an invented measurement target",()=>{
  const incomplete=recommendationEligibility({optionStatus:"viable",optionCategory:"no_intervention",comparisonComplete:false,hasRationale:true,hasExpectedOutcome:true,hasSimplestReliableBasis:true,measurementPlanCount:0});
  const result=recommendationEligibility({optionStatus:"viable",optionCategory:"no_intervention",comparisonComplete:true,hasRationale:true,hasExpectedOutcome:true,hasSimplestReliableBasis:true,measurementPlanCount:0});
  assert.equal(incomplete.eligible,false);
  assert.deepEqual(incomplete.missing,["complete tradeoff review"]);
  assert.equal(result.eligible,true);
});
