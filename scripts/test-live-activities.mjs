import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {pendingWidgetDoses} from '../src/widgetMedication.js';
const output=await build({entryPoints:['src/nativeLiveActivities.js'],bundle:true,write:false,format:'esm',plugins:[{name:'native-test',setup(b){
  b.onResolve({filter:/^@capacitor\/core$/},()=>({path:'core',namespace:'mock'}));
  b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const Capacitor={getPlatform:()=>globalThis.activityPlatform||"ios"};export const registerPlugin=()=>globalThis.activityBridge;'}));
}}]});
const calls=[];
globalThis.activityBridge={liveActivityStatus:async()=>({enabled:true,version:2,token:'ab'.repeat(32)}),syncFoodDrinkActivity:async value=>calls.push(value),endLiveActivities:async()=>calls.push('end')};
const activity=await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].text).toString('base64'));
const now=Date.parse('2026-12-31T12:00:00Z');
const entry=(id,type,time,due,childId='child')=>({id:'care-'+id,childId,rawCategory:'food',rawLogDate:'2026-12-31',time,rawData:{type,routine_reminder:due?{dueAt:due}:null}});
const food=entry('food','food','11:30','2026-12-31T12:30:00Z');
const drink=entry('drink','drink','11:45','2026-12-31T12:15:00Z');
assert.equal(activity.foodDrinkActivityReminders([food,drink],'child',now).length,2);
assert.equal(activity.foodDrinkActivityReminders([food],'child',now)[0].id,'food:2026-12-31T12:30:00.000Z');
assert.equal(activity.foodDrinkActivityReminders([food,entry('new','food','11:50',null)],'child',now).length,0,'a newer cancelled/non-reminder entry supersedes the old timer');
assert.equal(activity.foodDrinkActivityReminders([food],'another-child',now).length,0);
assert.equal(activity.foodDrinkActivityReminders([entry('later','food','11:50','2026-12-31T13:00:00Z')],'child',now).length,0);
assert.equal(activity.foodDrinkActivityReminders([food],'child',Date.parse('2026-12-31T12:30:00Z')).length,0);
assert.deepEqual(await activity.liveActivityRegistration(),{liveActivityToken:'ab'.repeat(32),liveActivityVersion:2});
assert.equal(activity.foodDrinkActivityReminders([food],'child',now,'Alex-Junior')[0].profileName,'Alex-Junior');
assert.equal(activity.foodDrinkActivityReminders([{...food,childId:'other'}],'other',now,'Sam')[0].profileName,'Sam');
const medNow=new Date(2026,11,31,12,5);
const medicines=[{name:'Example medicine',dose:'5 ml',times:['12:00'],scheduleDays:['every_day']},{name:'As needed',times:['12:00'],scheduleDays:['prn']}];
const pending=entries=>pendingWidgetDoses({medicines,entries,scheduled:()=>true,entryDate:entry=>entry.date,now:medNow});
const due=activity.medicationActivityReminders(pending([]),'child','Alex-Junior',medNow.getTime());
assert.equal(due.length,1);assert.equal(due[0].kind,'medication');assert.equal(due[0].profileName,'Alex-Junior');
assert.equal(due[0].medicineLabel,'Example medicine · 5 ml');
for(const status of ['given','skipped']){
 const logs=[{id:'dose',section:'Medication',medicationName:'Example medicine',medicationDose:'5ml',medicationStatus:status,date:new Date(2026,11,31,12,0)}];
 assert.equal(activity.medicationActivityReminders(pending(logs),'child','Alex-Junior',medNow.getTime()).length,0,status);
}
assert.equal(activity.medicationActivityReminders([{name:'Later',timestamp:medNow.getTime()/1000+600}],'child','Alex-Junior',medNow.getTime()).length,0);
assert.equal(activity.medicationActivityReminders([{name:'Old',timestamp:medNow.getTime()/1000-1201}],'child','Alex-Junior',medNow.getTime()).length,0);
await activity.endNativeLiveActivities();assert.deepEqual(calls,['end']);
globalThis.activityPlatform='android';assert.deepEqual(await activity.liveActivityRegistration(),{});
await activity.syncFoodDrinkActivity([food],'child');assert.deepEqual(calls,['end']);
console.log('PASS: Live Activity timing, separate food/drink, supersession, profile isolation, token permission and iPhone-only behaviour');
