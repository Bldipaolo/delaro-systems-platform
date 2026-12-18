import test from "node:test";
import assert from "node:assert/strict";
import { workflowScope, workflowSources, workflowModels } from "../lib/operating/workflow-scope.ts";
import { dashboardValue, valueTimeline } from "../lib/operating/workflow-value.ts";
import { executionWindow, usage } from "../lib/operating/analytics.ts";
import { timeLabel, periodUsage, byMonth } from "../lib/operating/dashboard.ts";

const day = "2026-12-16";
const month = "2026-12-01";
const rate = {workflow:"mail", automatic:true, kind:"minutes", unit:"draft", low:5, high:10,
  count:16, days:[{day,units:16}]};
const data = {month, issues:5, time:[], amounts:[], flows:[
  {id:"mail", name:"Same name", issues:1, estimate:rate, days:[{day,runs:50,ok:48,failed:2}]},
  {id:"dispatch", name:"Same name", issues:0, days:[{day,runs:15,ok:13,failed:2}]},
]};

test("same-day workflows with identical names keep independent cards, charts and automatic estimates", () => {
  const dispatch = workflowScope(data, ["dispatch"]);
  const mail = workflowScope(data, ["mail"]);
  assert.equal(dashboardValue(dispatch).value, "Pending");
  assert.equal(timeLabel(dispatch).value, "Pending");
  assert.equal(dispatch.issues, 0);
  assert.equal(mail.issues, 1);
  assert.equal(dashboardValue(mail).value, "80–160 min");
  assert.equal(valueTimeline(byMonth(mail,3).flows[0].estimate).at(-1).cumulative, 16);
  for (const n of [7,30,90]) {
    const stats = periodUsage(dispatch.flows,n,day);
    assert.equal(stats.runs,15);
    assert.equal(stats.reliability,100*13/15);
    assert.equal(executionWindow(dispatch.flows,n,day,true).points.at(-1).runs,15);
    assert.equal(periodUsage(mail.flows,n,day).runs,50);
    assert.equal(executionWindow(data.flows,n,day,true).points.at(-1).runs,65);
  }
  assert.deepEqual(usage(data.flows),{runs:65,ok:61,failed:4,reliability:100*61/65});
});

test("scoping never falls back to the organization or assigns shared value to a workflow", () => {
  const amounts = ["mail","dispatch",null,"unknown"].map(workflow=>({workflow,month,amount:10}));
  const org = {...data, amounts, time:amounts.slice(0,2)};
  for (const ids of [[],["unknown"],["Same name"]]) {
    const result = workflowScope(org,ids);
    assert.deepEqual([result.flows,result.amounts,result.time,result.issues],[[],[],[],0]);
  }
  const result = workflowScope(org,["dispatch","dispatch","unknown"]);
  assert.deepEqual(result.amounts,[amounts[1]]);
  assert.deepEqual(result.time,[amounts[1]]);
  assert.equal(usage(result.flows).runs,15);
  assert.equal(org.amounts.length,4);
  const models = [["mail","dispatch"],[],["mail"],["dispatch"]].map(workflowIds=>({valid:true,workflowIds}));
  assert.deepEqual(workflowModels([...models,{valid:false,workflowIds:["dispatch"]}],"dispatch"),[models[3]]);
});

test("shared metric history requires the exact visible source, active mapping and workflow", () => {
  const sources = ["mail","dispatch","mail"].map((workflow_id,id)=>({workflow_id,id,client_visible:id!==2}));
  const mappings = [0,1,2,0,0].map((source_id,id)=>({source_id,id,metric_id:"duration",
    status:id===3?"inactive":"active",client_visible:id!==4}));
  const readings = mappings.map(m=>({source_mapping_id:m.id,measurement_source_id:m.source_id,metric_id:m.metric_id}));
  const scope = workflowSources("mail",sources,mappings);
  assert.deepEqual(readings.filter(scope.accepts),[readings[0]]);
  assert.equal(scope.accepts({...readings[0],measurement_source_id:1}),false);
  assert.equal(scope.accepts({...readings[0],metric_id:"unrelated"}),false);
  assert.equal(scope.accepts({metric_id:"duration"}),false);
  assert.deepEqual(readings.filter(workflowSources("dispatch",sources,mappings).accepts),[readings[1]]);
});
