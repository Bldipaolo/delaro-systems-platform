import test from "node:test";
import assert from "node:assert/strict";
import {workflowComparison} from "../lib/measurement/workflow-story.ts";
const b={value:20,period_end:"2026-12-01",workflow_versions:["v1"],statistic_used:"median"};
const sample=(day,value,version="v1")=>({measured_at:`2026-12-${day}T12:00:00Z`,measured_value:value,workflow_version:version});
const points=[sample("01",99),sample("02",12),sample("03",18)];
test("comparison requires a verified reference and multiple later observations",()=>{
  assert.equal(workflowComparison(points,null,"decrease",null),null);
  assert.ok(workflowComparison(points,b,"decrease","2026-12-02").message);
});
test("direction and target semantics use the bounded current median",()=>{
  assert.equal(workflowComparison(points,b,"decrease",null).favorable,25);
  assert.equal(workflowComparison(points,b,"increase",null).favorable,-25);
  assert.equal(workflowComparison(points,b,"target",null).favorable,null);
});
test("a changed version or incompatible baseline statistic withholds comparison",()=>{
  assert.ok(workflowComparison([...points,sample("04",12,"v2")],b,"decrease",null).message);
  assert.ok(workflowComparison(points,{...b,statistic_used:"mean"},"decrease",null).message);
});
