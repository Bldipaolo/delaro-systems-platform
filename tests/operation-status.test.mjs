import test from "node:test";
import assert from "node:assert/strict";
import { operationStatus } from "../lib/measurement/operation-status.ts";
const base={connection:"connected",incident:false,signal:false,failed:false};
for (const [props,expected] of [
  [{incident:true,source:"stale"},"Needs attention"],[{signal:true},"Needs attention"],
  [{source:"stale"},"Data unavailable"],[{investigating:true},"Under investigation"],
  [{implementing:true},"Improvement in progress"],[{measuring:true},"Measuring result"],
  [{source:"healthy",baseline:false},"Establishing baseline"],
  [{source:"healthy",baseline:true,verifiedPerformance:true},"Healthy"],[{},"Monitoring"],
]) test(JSON.stringify(props),()=>assert.equal(operationStatus({...base,...props}),expected));
