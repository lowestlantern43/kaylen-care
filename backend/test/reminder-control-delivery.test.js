import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
let controls={},logs=[],sent=[],events=[];
const doseId='med:child:2026-12-31:23:55:Example';
const foodId='food:2027-01-01T00:10:00.000Z';
mock.module('../src/config.js',{namedExports:{config:{}}});
mock.module('../src/services/email.js',{namedExports:{sendAppEmail:async()=>({}),trialEndingReminderEmail:()=>({})}});
mock.module('../src/services/privacyConsent.js',{namedExports:{careAccessAllowed:async()=>true}});
mock.module('web-push',{defaultExport:{sendNotification:async()=>{},setVapidDetails:()=>{}}});
mock.module('../src/services/applePush.js',{namedExports:{applePushReady:()=>true,sendApplePush:async(subscription,payload)=>{sent.push(payload);}}});
mock.module('../src/db/pool.js',{namedExports:{query:async(sql,params)=>{
 if(sql.includes('cp.current_medications'))return {rows:[{family_id:'family',child_id:'child',first_name:'Alex',current_medications:'Example|5|ml|23:55|active||required||every_day'}]};
 if(sql.includes('SELECT latest.*'))return {rows:[{id:'food',family_id:'family',child_id:'child',created_by_user_id:'user',first_name:'Alex',data:{type:'food',routine_reminder:{dueAt:'2027-01-01T00:10:00Z'}}}]};
 if(sql.includes('FROM family_members'))return {rows:[{id:'user',settings:{pushEnabled:true,timeZone:'Europe/London'},reminder_controls:controls}]};
 if(sql.includes("category = 'medication'")){assert.equal(params[2],'2026-12-31');return {rows:logs};}
 if(sql.includes('SELECT id, endpoint, subscription'))return {rows:[{id:'phone',subscription:{platform:'ios',token:'cd'.repeat(32),liveActivityToken:'ab'.repeat(32),liveActivityVersion:2}}]};
 if(sql.includes("metadata->>'reminderKey'"))return {rows:events.includes(params[2])?[{id:'sent'}]:[]};
 if(sql.includes('INSERT INTO notification_events'))events.push(JSON.parse(params[8]).reminderKey);
 return {rows:[]};
}}});
const {runDueReminderScan}=await import('../src/services/pushNotifications.js');
test('cancel and repeated snooze suppress alerts and re-alert once; given/skipped doses stay resolved after midnight',async()=>{
 const now=Date.parse('2027-01-01T00:20:00Z');
 const make=(action,until)=>({action,until,familyId:'family',childId:'child',expiresAt:now+86400000});
 for(const action of ['cancel','snooze']){
  sent=[];events=[];controls={[doseId]:make(action,now),[foodId]:make(action,now)};logs=[];
  await runDueReminderScan(new Date(now-1));assert.equal(sent.length,0,action+' before snooze');
  await runDueReminderScan(new Date(now));assert.equal(sent.length,action==='snooze'?2:0,action);
  if(action==='snooze'){
   assert.equal(sent.find(p=>p.type==='medication').routineActivity.dueAt,now/1000);
   assert.equal(sent.find(p=>p.type==='foodDrink').routineActivity,undefined,'overdue food uses a normal alert');
   await runDueReminderScan(new Date(now+300000));assert.equal(sent.length,2,'no duplicate re-alert');
   controls[doseId]=make('snooze',now+900000);controls[foodId]=make('cancel');
   await runDueReminderScan(new Date(now+900000));assert.equal(sent.length,3,'second snooze can re-alert once');
  }
 }
 for(const status of ['given','skipped']){
  sent=[];events=[];controls={[doseId]:make('snooze',now),[foodId]:make('cancel')};
  logs=[{log_time:'23:55',data:{medicine:'Example',status}}];
  await runDueReminderScan(new Date(now));assert.equal(sent.length,0,status);
 }
});
