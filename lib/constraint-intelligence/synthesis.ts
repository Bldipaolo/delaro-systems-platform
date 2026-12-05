import { createHash } from "node:crypto";
import { scoreConstraintHypothesis } from "./scoring.ts";
import type { ConstraintCandidateDraft, SynthesisCounterevidence, SynthesisSignal } from "./types.ts";

function digest(parts: string[]) {
  return createHash("sha256").update(parts.join(":"), "utf8").digest("hex");
}

function overlappingGroups(signals: SynthesisSignal[]) {
  const sorted = signals.toSorted((a,b)=>Date.parse(a.currentWindowStart ?? a.currentWindowEnd)-Date.parse(b.currentWindowStart ?? b.currentWindowEnd));
  const groups: SynthesisSignal[][]=[];
  for(const signal of sorted){
    const start=Date.parse(signal.currentWindowStart ?? signal.currentWindowEnd);
    const last=groups.at(-1);
    const lastEnd=last ? Math.max(...last.map((item)=>Date.parse(item.currentWindowEnd))) : Number.NEGATIVE_INFINITY;
    if(!last || start>lastEnd+24*60*60*1000) groups.push([signal]); else last.push(signal);
  }
  return groups;
}

function concentratedId(signals:SynthesisSignal[],field:"stepId"|"systemId"){
  const counts=new Map<string,number>();
  for(const signal of signals){const value=signal[field]; if(value) counts.set(value,(counts.get(value)??0)+1);}
  const winner=[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
  return winner && winner[1]>=2 && winner[1]/signals.length>=.6 ? winner[0] : null;
}

const dimensionFamilies: Array<[string, RegExp]> = [
  ["quality", /\b(error|exception|duplicate|defect|accuracy|quality|rework|reject)\w*\b/i],
  ["flow", /\b(latency|duration|time|wait|queue|response|scheduling|cycle|turnaround|sla|escalation)\w*\b/i],
  ["capacity", /\b(volume|throughput|capacity|load|demand|staff|utilization)\w*\b/i],
  ["reliability", /\b(failure|reliability|availability|downtime|degraded|health|outage)\w*\b/i],
  ["decision", /\b(approval|decision|policy|authorization)\w*\b/i],
  ["handoff", /\b(handoff|transfer|routing|assignment)\w*\b/i],
  ["commercial", /\b(conversion|revenue|sales|lead|retention)\w*\b/i],
];

export function signalDimensionFamily(signal:SynthesisSignal) {
  const description=`${signal.dimensionName} ${signal.title}`;
  const semantic=dimensionFamilies.find(([,pattern])=>pattern.test(description));
  if(semantic) return semantic[0];
  if(signal.signalType.startsWith("workflow_failure")||signal.signalType==="workflow_repeated_failures"||signal.signalType==="source_degraded") return "reliability";
  if(signal.signalType==="workflow_duration") return "flow";
  if(signal.signalType==="workflow_throughput"||signal.signalType==="metric_volume") return "capacity";
  return signal.signalType.startsWith("metric_") ? "metric-performance" : signal.signalType;
}

function patternPartition(signal:SynthesisSignal){
  return [signal.stepId??"process",signal.systemId??"no-system",signalDimensionFamily(signal)].join(":");
}

export function synthesizeConstraintCandidates(input:{signals:SynthesisSignal[];counterevidence:SynthesisCounterevidence[]}):ConstraintCandidateDraft[]{
  const byPattern=new Map<string,SynthesisSignal[]>();
  for(const signal of input.signals){
    if(!signal.processId || !["active","acknowledged"].includes(signal.status)) continue;
    const key=`${signal.processId}:${patternPartition(signal)}`;
    byPattern.set(key,[...(byPattern.get(key)??[]),signal]);
  }
  const candidates:ConstraintCandidateDraft[]=[];
  for(const processSignals of byPattern.values()){
    const processId=processSignals[0].processId;
    const groups=overlappingGroups(processSignals).filter((group)=>group.length>=2);
    for(const signals of groups.slice(-1)){
      const independentEntities=new Set(signals.map((signal)=>signal.metricId ? `metric:${signal.metricId}` : signal.workflowId ? `workflow:${signal.workflowId}` : signal.id));
      if(signals.length<2 || independentEntities.size<2) continue;
      const stepId=concentratedId(signals,"stepId");
      const systemId=concentratedId(signals,"systemId");
      const signalFamily=signalDimensionFamily(signals[0]);
      const relevantCounterevidence=input.counterevidence.filter((item)=>item.processId===processId);
      const mappedParts=signals.map((signal)=>.6+(signal.stepId?.length? .2:0)+(signal.systemId?.length? .2:0));
      const mappingQuality=mappedParts.reduce((sum,value)=>sum+value,0)/mappedParts.length;
      const sourceTrust=signals.filter((signal)=>signal.sourceTrusted).length/signals.length;
      const recurrence=Math.min(1,signals.reduce((sum,signal)=>sum+Math.min(5,signal.consecutivePeriods),0)/(signals.length*5));
      const score=scoreConstraintHypothesis({supportingSignals:signals,counterevidenceStrengths:relevantCounterevidence.map((item)=>item.strength),
        processConcentration:1,mappingQuality,sourceTrust,recurrence,economicContextPresent:signals.some((signal)=>signal.economicContextPresent),
        unknownCount:(stepId?0:1)+(systemId?0:1)+1});
      if(score.total<35 || sourceTrust<.5) continue;
      const processName=signals[0].processName;
      const stepName=stepId ? signals.find((signal)=>signal.stepId===stepId)?.stepName : null;
      const focus=stepName ?? processName;
      const unknowns=[...(!stepId?["The specific process step is not yet validated"]:[]),...(!systemId?["The involved system or handoff is not established"]:[]),"Workload, staffing, and approval volume have not been compared"];
      const patternDimensions={version:2 as const,stepId,systemId,signalFamily};
      candidates.push({organizationId:signals[0].organizationId,clusterKey:digest([signals[0].organizationId,processId,stepId??"process",systemId??"no-system",signalFamily,"pattern-v2"]),patternDimensions,
        title:`${focus} constraint candidate`,summary:`Evidence suggests persistent operational changes are concentrated in ${focus}. This association requires validation and does not establish cause.`,
        hypothesisType:"operational",operationalAreaId:signals[0].operationalAreaId,processId,stepId,systemId,
        windowStart:signals.map((signal)=>signal.currentWindowStart ?? signal.currentWindowEnd).toSorted()[0],
        windowEnd:signals.map((signal)=>signal.currentWindowEnd).toSorted().at(-1)!,supportingSignals:signals,
        counterevidence:relevantCounterevidence,unknowns,investigationSuggestions:[`Compare step-level timing within ${processName}`,
          "Review workload and available operating capacity for the same period","Inspect handoff, approval, and rework volume before selecting an intervention"],score});
    }
  }
  return candidates;
}
