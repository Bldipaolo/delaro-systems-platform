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
