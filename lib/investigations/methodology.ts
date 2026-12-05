import type { CausalConfidence, InvestigationEvidenceView, TradeoffRating } from "./types.ts";

export function evidenceCompleteness(input:{evidence:InvestigationEvidenceView[];openQuestions:number;unknowns:number}){
  const observed=input.evidence.filter((item)=>item.statementType==="observed_fact").length;
  const counter=input.evidence.some((item)=>item.role==="counterevidence");
  if(observed>=4&&counter&&input.openQuestions===0&&input.unknowns<=1) return "high" as const;
  if(observed>=2&&(counter||input.openQuestions<=2)) return "moderate" as const;
  return "low" as const;
}

export function causalConfidence(input:{supporting:number;counterevidence:number;unknowns:number;independentSources:number;temporalAlignment:boolean;mappingQuality:"low"|"moderate"|"high"}):CausalConfidence{
  let score=Math.min(3,input.supporting)+Math.min(2,input.independentSources)+(input.temporalAlignment?1:0)+(input.mappingQuality==="high"?2:input.mappingQuality==="moderate"?1:0);
  score-=Math.min(3,input.counterevidence)+Math.min(3,input.unknowns);
  return score>=5?"high":score>=2?"moderate":"low";
}

export const requiredTradeoffDimensions=["implementation_difficulty","organizational_complexity","risk","time_to_value","maintainability"] as const;
const burdenDimensions=new Set<string>(requiredTradeoffDimensions);
const ratingValue:Record<TradeoffRating,number>={unknown:99,low:1,medium:2,high:3};

export function tradeoffCompleteness(option:{expectedImpact:TradeoffRating;evaluations:Array<{dimension:string;rating:TradeoffRating}>}){
  const ratings=new Map(option.evaluations.map((item)=>[item.dimension,item.rating]));
  const missingDimensions:string[]=[];
  if(option.expectedImpact==="unknown") missingDimensions.push("expected_operational_impact");
  for(const dimension of requiredTradeoffDimensions){
    if(!ratings.has(dimension)||ratings.get(dimension)==="unknown") missingDimensions.push(dimension);
  }
  return {complete:missingDimensions.length===0,missingDimensions};
}

export function compareSimplestReliableOptions(options:Array<{id:string;status:string;expectedImpact:TradeoffRating;evaluations:Array<{dimension:string;rating:TradeoffRating}>}>){
  return options.filter((option)=>option.status==="viable")
    .map((option)=>{
      const completeness=tradeoffCompleteness(option);
      return {optionId:option.id,impact:option.expectedImpact==="unknown"?null:ratingValue[option.expectedImpact],burden:completeness.complete?option.evaluations
        .filter((item)=>burdenDimensions.has(item.dimension)).reduce((sum,item)=>sum+ratingValue[item.rating],0):null,
        comparisonStatus:completeness.complete?"complete" as const:"incomplete" as const,missingDimensions:completeness.missingDimensions};
    })
    .toSorted((a,b)=>Number(b.comparisonStatus==="complete")-Number(a.comparisonStatus==="complete")
      ||(b.impact??-1)-(a.impact??-1)||((a.burden??Number.POSITIVE_INFINITY)-(b.burden??Number.POSITIVE_INFINITY))||a.optionId.localeCompare(b.optionId));
}

export function recommendationEligibility(input:{optionStatus:string;optionCategory:string;comparisonComplete:boolean;hasRationale:boolean;hasExpectedOutcome:boolean;hasSimplestReliableBasis:boolean;measurementPlanCount:number}){
  const missing:string[]=[];
  if(input.optionStatus!=="viable") missing.push("reviewed viable intervention");
  if(!input.comparisonComplete) missing.push("complete tradeoff review");
  if(!input.hasRationale) missing.push("recommendation rationale");
  if(!input.hasExpectedOutcome) missing.push("expected operational outcome");
  if(!input.hasSimplestReliableBasis) missing.push("simplest reliable basis");
  if(input.optionCategory!=="no_intervention"&&input.measurementPlanCount===0) missing.push("measurement plan");
  return {eligible:missing.length===0,missing};
}
