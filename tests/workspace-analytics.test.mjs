import test from 'node:test';
import assert from 'node:assert/strict';
import {usage,series,valueGroups,contribution,timeGroups,valueLabel} from '../lib/operating/analytics.ts';
test('dated and historical buckets count once and unfinished runs do not dilute reliability',()=>{
  const flows=[{days:[{day:null,runs:8,ok:6,failed:2},{day:'2026-12-01',runs:3,ok:1,failed:1}]}];
  assert.equal(usage(flows).runs,11);
  assert.deepEqual(usage(flows,'2026-12-01'),{runs:3,ok:1,failed:1,reliability:50});
});
test('monthly series carries forward earlier periods and retains negative movement',()=>{
  assert.deepEqual(series([{month:null,value:10},{month:'2026-12',value:-3}]),[{month:'2026-12',value:-3,cumulative:7}]);
});
test('pending and shared value have no contribution ranking; currencies stay separate',()=>{
  const a={currency:'USD',category:'capacity_creation',workflow:'x',amount:10};
  assert.equal(valueLabel([]),'Pending');
  assert.equal(valueGroups([a,{...a,currency:'CAD'}]).length,2);
  assert.deepEqual(contribution([a,{...a,workflow:null}]),[]);
});
test('workflows sharing a display name retain distinct process-hour series',()=>{
  const flows=['a','b'].map(id=>({id,name:'Dispatch'}));
  const time=flows.map(({id})=>({workflow:id,month:'2026-12',hours:-2}));
  assert.equal(timeGroups({flows,time,amounts:[]}).length,2);
});

import {executionWindow} from '../lib/operating/analytics.ts';
const fixture={
 flows:[{id:"mail",name:"Email intake",days:[{day:"2026-10-01",runs:8,ok:8,failed:0},{day:"2026-12-10",runs:3,ok:2,failed:1}],issues:1},
        {id:"route",name:"Routing",days:[{day:"2026-12-10",runs:7,ok:7,failed:0}],issues:0}],
 amounts:["mail","route"].flatMap((workflow,i)=>["2026-10-01","2026-11-01","2026-12-01"].map(month=>({workflow,category:"labor_savings",currency:"USD",month,amount:100*(i+1),hours:2*(i+1)}))),
 time:[{workflow:"mail",month:"2026-12-01",hours:4,samples:8}]
};
test('volume periods preserve UTC gaps, status counts and multi-workflow totals',()=>{
 for(const range of [7,30,90]){
  const result=executionWindow(fixture.flows,range,"2026-12-13");
  assert.equal(result.points.length,range);
  assert.deepEqual(result.points.find(p=>p.day==="2026-12-10"),{day:"2026-12-10",runs:10,ok:9,failed:1});
  assert.equal(result.points.at(-1).runs,0);
 }
 assert.deepEqual(executionWindow([],90,"2026-12-13").ranges,[7]);
});
test('verified fixture exposes signed time categories, cumulative USD and safe shares',()=>{
 assert.equal(timeGroups(fixture).length,2);
 assert.equal(series(fixture.amounts.map(a=>({value:a.amount,month:a.month}))).at(-1).cumulative,900);
 assert.equal(contribution(fixture.amounts)[0].id,"route");
 assert.equal(contribution(fixture.amounts)[0].share,2/3);
});

import {illustrativeImpact} from '../lib/operating/illustrative-impact.ts';
test('display example reconciles the financial timeline, latest month and workflow rankings',()=>{
  const {amounts,month}=illustrativeImpact;
  const timeline=series(amounts.map(a=>({month:a.month,value:a.amount})));
  assert.equal(timeline.length,6);
  assert.equal(timeline.at(-1).month,month);
  assert.equal(timeline.at(-1).value,5300);
  assert.equal(timeline.at(-1).cumulative,19150);
  assert.equal(contribution(amounts).reduce((sum,r)=>sum+r.value,0),19150);
  assert.ok(amounts.every(a=>a.workflow.startsWith('example-') && a.amount===50*a.hours));
});
