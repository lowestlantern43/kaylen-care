import {test} from 'node:test';
import assert from 'node:assert/strict';
import {liveActivityPayload,validLiveActivityToken} from '../src/services/liveActivityPayload.js';

test('ActivityKit starts a bounded countdown with an alert and no child name or notes in attributes',()=>{
  const now=Date.parse('2026-12-31T12:00:00Z');
  const payload={title:'Drink reminder',body:'Your chosen drink time is coming up.',routineActivity:{id:'log:due',childId:'child',kind:'drink',dueAt:now/1000+1800,childName:'Private name',notes:'Private notes'}};
  const json=JSON.parse(liveActivityPayload(payload,now));
  assert.equal(json.aps.event,'start');assert.equal(json.aps['attributes-type'],'FoodDrinkActivityAttributes');
  assert.deepEqual(json.aps.attributes,{reminderId:'log:due',childId:'child',kind:'drink'});
  assert.deepEqual(json.aps['content-state'],{startedAt:now/1000,dueAt:now/1000+1800});
  assert.equal(json.aps['stale-date'],now/1000+1800);assert.equal(json.aps.alert.sound,'default');
  assert.ok(!JSON.stringify(json).includes('Private'));
  for(const update of [{dueAt:now/1000},{dueAt:now/1000+1801},{kind:'medication'},{id:'a'.repeat(161)}])assert.throws(()=>liveActivityPayload({...payload,routineActivity:{...payload.routineActivity,...update}},now));
  assert.equal(validLiveActivityToken('ab'.repeat(32)),true);assert.equal(validLiveActivityToken('../token'),false);
});
