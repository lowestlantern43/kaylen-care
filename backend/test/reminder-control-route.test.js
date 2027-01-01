import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
let allowed=true,queries=[];
mock.module('../src/middleware/auth.js',{namedExports:{requireAuth:(req,res,next)=>{req.user={id:'user'};next();}}});
mock.module('../src/middleware/platformAdmin.js',{namedExports:{requirePlatformAdmin:(req,res,next)=>next()}});
mock.module('../src/services/pushNotifications.js',{namedExports:{disablePushSubscription:async()=>{},ensureNotificationSchema:async()=>{},getPushConfig:()=>({}),savePushSubscription:async()=>{},sendPushToUser:async()=>{},runDueReminderScan:async()=>{}}});
mock.module('../src/db/pool.js',{namedExports:{query:async(sql,params)=>{
 queries.push({sql,params});
 if(sql.includes('SELECT c.id'))return {rows:allowed?[{id:'child'}]:[]};
 if(sql.includes('INSERT INTO user_preferences'))return {rows:[{value:{[params[1]]:JSON.parse(params[2])}}]};
 return {rows:[]};
}}});
const {notificationsRouter}=await import('../src/routes/notifications.routes.js');
test('reminder actions require family membership and save an atomic personal 15-minute snooze',async()=>{
 const app=express();app.use(express.json());app.use('/notifications',notificationsRouter);app.use((e,req,res,next)=>res.status(e.status||500).json({error:e.message}));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 const url=`http://127.0.0.1:${server.address().port}/notifications/reminder-control`;
 const body={familyId:'11111111-1111-4111-8111-111111111111',childId:'22222222-2222-4222-8222-222222222222',reminderId:'dose:example',action:'snooze'};
 const post=payload=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 try{
  for(const payload of [{...body,action:'given'},{...body,childId:'invalid'},{...body,reminderId:'x'.repeat(161)}])assert.equal((await post(payload)).status,400);
  allowed=false;queries=[];assert.equal((await post(body)).status,400);assert.equal(queries.some(q=>q.sql.includes('INSERT')),false);
  allowed=true;queries=[];const before=Date.now();const response=await post(body);assert.equal(response.status,200);
  const value=(await response.json()).data[body.reminderId];assert.ok(value.until>=before+900000&&value.until<=Date.now()+900000);
  const access=queries.find(q=>q.sql.includes('SELECT c.id'));assert.deepEqual(access.params,[body.childId,body.familyId,'user']);assert.match(access.sql,/fm.deleted_at IS NULL/);
  const save=queries.find(q=>q.sql.includes('INSERT'));assert.equal(save.params[0],'user');assert.match(save.sql,/\|\| EXCLUDED.value/);
  assert.equal((await post({...body,action:'cancel'})).status,200);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
