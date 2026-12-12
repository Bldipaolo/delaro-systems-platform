import assert from "node:assert/strict";
import test from "node:test";
import {clientState,compareRecords,sectionCount} from "../lib/portfolio/action-center.ts";

const record=(kind,attrs={})=>({kind,record_id:kind,title:kind,section:"action",total:1,priority:3,changed_at:null,severity:null,...attrs});
test("critical incidents precede high incidents and routine reviews",()=>{
  const rows=[record("baseline",{priority:5}),record("incident",{priority:1,severity:"high"}),record("incident",{priority:1,severity:"critical"})];
  assert.equal(rows.sort(compareRecords)[0].severity,"critical");
});
test("one material issue determines the client rollup across monitored workflows",()=>{
  const workflows=Array.from({length:5},()=>record("workflow",{section:"work"}));
  assert.equal(clientState([...workflows,record("incident"),record("source")]),"Needs attention");
  assert.equal(clientState([...workflows,record("investigation"),record("source")]),"Data unavailable");
  assert.equal(clientState([...workflows,record("implementation",{title:"Development"})]),"Improvement in progress");
  assert.equal(clientState([...workflows,record("comparison")]),"Measuring result");
});
test("a bounded preview counts each complete category once",()=>{
  const rows=[record("baseline",{total:37}),record("baseline",{total:37}),record("incident"),record("workflow",{section:"work"})];
  assert.equal(sectionCount(rows,"action"),38);
  assert.equal(sectionCount(rows,"work"),1);
});
