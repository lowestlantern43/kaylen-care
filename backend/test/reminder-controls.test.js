import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reminderControl,reminderDelivery} from '../src/services/reminderControls.js';
const now=Date.parse('2027-01-01T00:05:00Z');
const scoped=(action,until=now+900000)=>({familyId:'family',childId:'child',action,until,expiresAt:now+86400000});
test('cancel only suppresses the matching account preference, family and profile',()=>{
 const controls={dose:scoped('cancel')};
 assert.equal(reminderDelivery(controls,'dose','family','child',now,now).ready,false);
 for(const [id,family,child] of [['other','family','child'],['dose','other','child'],['dose','family','other']]){
  assert.equal(reminderDelivery(controls,id,family,child,now,now).ready,true);
 }
 assert.equal(reminderControl({dose:{...scoped('cancel'),expiresAt:now}},'dose','family','child',now),null);
});
test('15-minute snooze re-alerts once using a new deduplication key, including across midnight',()=>{
 const original=now-1800000,until=now+900000;
 const controls={dose:scoped('snooze',until)};
 assert.equal(reminderDelivery(controls,'dose','family','child',original,until-1).ready,false);
 const delivery=reminderDelivery(controls,'dose','family','child',original,until);
 assert.equal(delivery.ready,true);assert.equal(delivery.at,until);assert.equal(delivery.suffix,`:snooze:${until}`);
 assert.equal(reminderDelivery(controls,'dose','family','child',original,until+1200001).ready,false);
 controls.dose=scoped('snooze',until+900000);
 assert.notEqual(reminderDelivery(controls,'dose','family','child',original,until+900000).suffix,delivery.suffix);
});
test('malformed or expired controls never alter the original reminder',()=>{
 for(const control of [null,{},scoped('other'),scoped('snooze','bad'),{...scoped('cancel'),expiresAt:'bad'}]){
  assert.equal(reminderDelivery({dose:control},'dose','family','child',now,now).ready,true);
 }
});
