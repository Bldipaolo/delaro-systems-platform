export function elapsedMinutes(start:string|null,end:string|null){
  if(!start||!end) return null;
  const value=(new Date(end).getTime()-new Date(start).getTime())/60_000;
  return Number.isFinite(value)&&value>=0?Math.round(value):null;
}

export function responseDurations(input:{detectedAt:string;acknowledgedAt:string|null;investigationStartedAt:string|null;mitigatedAt:string|null;resolvedAt:string|null;closedAt:string|null}){
  return {
    acknowledge:elapsedMinutes(input.detectedAt,input.acknowledgedAt),
    investigate:elapsedMinutes(input.detectedAt,input.investigationStartedAt),
    mitigate:elapsedMinutes(input.detectedAt,input.mitigatedAt),
    resolve:elapsedMinutes(input.detectedAt,input.resolvedAt),
    close:elapsedMinutes(input.detectedAt,input.closedAt),
  };
}
