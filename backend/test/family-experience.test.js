import {test, mock} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import {config} from '../src/config.js';
import {createSessionToken, sessionCookieName} from '../src/utils/sessions.js';
import {errorHandler} from '../src/middleware/errorHandler.js';

config.databaseUrl='postgres://test:test@127.0.0.1:1/test';
config.sessionSecret='family-experience-test-only';
let canWrite=true;
mock.module('../src/services/planAccess.js',{namedExports:{getFamilyPlanAccess:async()=>({canEditLogs:canWrite})}});
const {productFeedbackRouter}=await import('../src/routes/productFeedback.routes.js');
const {visualRoutineRouter}=await import('../src/routes/visualRoutine.routes.js');
const {pool}=await import('../src/db/pool.js');
const user='11111111-1111-4111-8111-111111111111', family='22222222-2222-4222-8222-222222222222', child='33333333-3333-4333-8333-333333333333', requestId='44444444-4444-4444-8444-444444444444';

async function serverFor(router,path,run) {
  const app=express();app.use(express.json(),cookieParser());app.use(path,router);app.use(errorHandler);
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const cookie=`${sessionCookieName}=${createSessionToken({id:user,email:'test@example.invalid'})}`;
  const request=async(url,method='GET',body,auth=true)=>fetch(`http://127.0.0.1:${server.address().port}${url}`,{method,headers:{'Content-Type':'application/json',...(auth?{cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
  try {await run(request);}finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}

test('feedback prompts are owned, optional, durable, restricted to admins and available without an active plan',async()=>{
  const original=pool.query;let admin=false,member=true,cancelled=true,requestActive=true;const answers=[];let published=0;
  pool.query=async(sql,params)=>{
    if(sql.includes('FROM users')&&sql.includes('platform_status'))return {rows:[{id:user,email:'test@example.invalid',is_platform_admin:admin,platform_status:'active'}]};
    if(sql.includes('CREATE TABLE IF NOT EXISTS'))return {rows:[]};
    if(sql.startsWith('SELECT prompt_key'))return {rows:answers};
    if(sql.includes('FROM subscriptions s')) {
      assert.match(sql,/fm.role = 'owner'/);assert.match(sql,/fm.user_id = \$1/);assert.deepEqual(params,[user]);
      return {rows:cancelled&&member?[{family_id:family,stripe_subscription_id:'sub_test',current_period_end:'2026-12-31T12:00:00Z'}]:[]};
    }
    if(sql.includes('SELECT id, question FROM product_feedback_requests'))return {rows:requestActive?[{id:requestId,question:'What should improve?'}]:[]};
    if(sql.startsWith('INSERT INTO product_feedback_answers')) {
      assert.equal(params[0],user);assert.match(sql,/ON CONFLICT\(user_id, prompt_key\) DO NOTHING/);
      answers.push({prompt_key:params[1],created_at:new Date().toISOString()});return {rows:[]};
    }
    if(sql.includes('INSERT INTO product_feedback_requests')){published++;return {rows:[{id:requestId}]};}
    return {rows:[]};
  };
  try {await serverFor(productFeedbackRouter,'/feedback',async request=>{
    assert.equal((await request('/feedback/prompts','GET',null,false)).status,401);
    const prompt=(await (await request('/feedback/prompts')).json()).data[0];assert.equal(prompt.kind,'cancellation');
    assert.equal((await request('/feedback/answers','POST',{key:'cancellation:someone-else',message:'forged'})).status,404);
    assert.equal((await request('/feedback/answers','POST',{key:prompt.key})).status,400);
    assert.equal((await request('/feedback/answers','POST',{key:prompt.key,reason:'cost',message:'A suggestion'})).status,201);
    assert.equal(answers.length,1);
    const next=(await (await request('/feedback/prompts')).json()).data[0];assert.equal(next.kind,'request');
    assert.equal((await request('/feedback/answers','POST',{key:next.key,dismissed:true})).status,201);
    assert.deepEqual((await (await request('/feedback/prompts')).json()).data,[]);
    assert.equal((await request('/feedback/admin')).status,403);
    assert.equal((await request('/feedback/admin/requests','POST',{question:'Hi'})).status,403);assert.equal(published,0);
    admin=true;
    assert.equal((await request('/feedback/admin/requests','POST',{question:'What can we improve?'})).status,201);assert.equal(published,1);
    assert.equal((await request('/feedback/admin/requests','POST',{question:'x'.repeat(301)})).status,400);
    assert.deepEqual((await (await request('/feedback/prompts')).json()).data,[]);
    admin=false;answers.length=0;cancelled=false;requestActive=false;
    assert.deepEqual((await (await request('/feedback/prompts')).json()).data,[]);
    requestActive=true;member=false;cancelled=true;
    assert.equal((await (await request('/feedback/prompts')).json()).data[0].kind,'request');
  });}finally {pool.query=original;}
});

test('routine writes respect family boundaries, roles, view-only access, validation and concurrent updates',async()=>{
  const original=pool.query;let role='parent',childPresent=true,member=true,routine=null,writes=0;
  pool.query=async(sql,params)=>{
    if(sql.includes('FROM users')&&sql.includes('platform_status'))return {rows:[{id:user,email:'test@example.invalid',platform_status:'active'}]};
    if(sql.includes('FROM family_members fm'))return {rows:member?[{family_id:family,role,platform_status:'active'}]:[]};
    if(sql.startsWith('SELECT id FROM children')){assert.deepEqual(params,[child,family]);return {rows:childPresent?[{id:child}]:[]};}
    if(sql.includes('CREATE TABLE IF NOT EXISTS'))return {rows:[]};
    if(sql.startsWith('SELECT steps'))return {rows:routine?[routine]:[]};
    if(sql.startsWith('INSERT INTO child_visual_routines')) {
      if(routine)return {rows:[]};writes++;routine={steps:JSON.parse(params[1]),currentIndex:params[2],version:1};return {rows:[routine]};
    }
    if(sql.startsWith('UPDATE child_visual_routines')) {
      if(!routine||routine.version!==params[3])return {rows:[]};writes++;routine={steps:JSON.parse(params[1]),currentIndex:params[2],version:routine.version+1};return {rows:[routine]};
    }
    throw Error('Unexpected routine query');
  };
  const url=`/families/${family}/children/${child}/routine`,body={steps:[{icon:'food',label:'Snack'},{icon:'play',label:'Play'}],currentIndex:0,expectedVersion:0};
  try {await serverFor(visualRoutineRouter,'/families/:familyId/children/:childId/routine',async request=>{
    assert.equal((await request(url,'GET',null,false)).status,401);
    childPresent=false;assert.equal((await request(url)).status,404);childPresent=true;
    member=false;assert.equal((await request(url)).status,404);member=true;
    role='viewer';assert.equal((await request(url,'PATCH',body)).status,403);assert.equal((await request(url)).status,200);
    role='parent';canWrite=false;assert.equal((await request(url,'PATCH',body)).status,403);canWrite=true;
    assert.equal((await request(url,'PATCH',{...body,steps:[{icon:'bad',label:'Oops'}]})).status,400);
    assert.equal((await request(url,'PATCH',{...body,currentIndex:3})).status,400);
    assert.equal((await request(url,'PATCH',body)).status,200);assert.equal(writes,1);
    assert.equal((await request(url,'PATCH',body)).status,409);assert.equal(writes,1);
    role='carer';assert.equal((await request(url,'PATCH',{...body,currentIndex:1,expectedVersion:1})).status,200);assert.equal(routine.currentIndex,1);
    assert.equal((await request(url,'PATCH',{...body,currentIndex:2,expectedVersion:1})).status,409);
    assert.equal((await request(url,'PATCH',{...body,currentIndex:2,expectedVersion:2})).status,200);assert.equal(routine.currentIndex,2);
  });}finally {pool.query=original;canWrite=true;}
});
