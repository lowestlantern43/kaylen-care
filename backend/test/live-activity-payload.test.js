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

test('profile names are explicit and medication activities are restricted to the existing due window',()=>{
  const now=Date.parse('2026-12-31T12:05:00Z');
  const payload={title:'Medication reminder',body:'Scheduled dose',routineActivity:{id:'med:child:date:time:example',childId:'child',familyId:'family',kind:'medication',profileName:'Alex-Junior',medicineLabel:'Example medicine · recorded dose',dueAt:now/1000-300,notes:'Never copy care notes'}};
  const data=JSON.parse(liveActivityPayload(payload,now));
  assert.equal(data.aps.attributes.profileName,'Alex-Junior');assert.equal(data.aps.attributes.familyId,'family');
  assert.equal(data.aps.attributes.medicineLabel,'Example medicine · recorded dose');
  assert.equal(data.aps['stale-date'],payload.routineActivity.dueAt+1200);
  assert.equal(data.aps['relevance-score'],100);assert.ok(!JSON.stringify(data).includes('Never copy'));
  for(const dueAt of [now/1000+1,now/1000-1201])assert.throws(()=>liveActivityPayload({...payload,routineActivity:{...payload.routineActivity,dueAt}},now));
});
