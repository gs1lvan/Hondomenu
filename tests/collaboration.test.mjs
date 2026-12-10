import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../worker/api.js';
import {database} from '../scripts/sqlite-adapter.mjs';
const send=(DB,path,body,token)=>api(new Request(`https://menu.test${path}`,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});
async function setup(){const DB=database();const response=await send(DB,'/api/groups',{names:['Silván','Familia B','Familia C','Familia D']});assert.equal(response.status,201);const owner=await response.json();const join=await send(DB,`/api/groups/${owner.roomId}/join`,{key:owner.inviteKey,familyId:'f2'});assert.equal(join.status,200);return {DB,owner,guest:await join.json(),path:`/api/groups/${owner.roomId}`};}
test('El calendario contiene 3 desayunos, 3 comidas y 3 cenas, sin platos inventados',async()=>{const {DB,owner}=await setup();assert.equal(owner.state.meals.length,9);for(const type of ['breakfast','lunch','dinner'])assert.equal(owner.state.meals.filter(m=>m.type===type).length,3);assert.equal(owner.state.meals.filter(m=>m.day==='3').length,1);assert.ok(owner.state.meals.every(m=>m.proposals.length===0));DB.close();});
test('Dos familias comparten datos, solo coordinación confirma y una edición reabre el menú',async()=>{
  const {DB,owner,guest,path}=await setup();
  const add=await send(DB,`${path}/actions`,{revision:0,action:{type:'add',mealId:'31-lunch',course:'aperitivos',title:'Ensalada',volunteer:true}},guest.token);assert.equal(add.status,200);const data=await add.json(),proposalId=data.state.meals[0].proposals[0].id;
  const read=await(await send(DB,path,null,owner.token)).json();assert.equal(read.state.meals[0].proposals[0].owner,'f2');
  const forbidden=await send(DB,`${path}/actions`,{revision:1,action:{type:'confirm',mealId:'31-lunch',proposalId}},guest.token);assert.equal(forbidden.status,403);
  const choose=await send(DB,`${path}/actions`,{revision:1,action:{type:'confirm',mealId:'31-lunch',proposalId}},owner.token);assert.equal(choose.status,200);
  const finalize=await send(DB,`${path}/actions`,{revision:2,action:{type:'finalize',mealId:'31-lunch'}},owner.token);assert.equal((await finalize.json()).state.meals[0].finalized,true);
  const edit=await send(DB,`${path}/actions`,{revision:3,action:{type:'edit',mealId:'31-lunch',proposalId,title:'Ensalada de tomate',responsible:['f2'],rations:12,preparation:'cook',ingredients:'Tomates'}},guest.token);const changed=await edit.json();assert.equal(edit.status,200);assert.equal(changed.state.meals[0].finalized,false);assert.equal(changed.state.meals[0].proposals[0].confirmed,false);DB.close();
});
test('Las escrituras concurrentes no borran cambios y las familias no editan propuestas ajenas',async()=>{
  const {DB,owner,guest,path}=await setup();const action={type:'add',mealId:'1-breakfast',course:'breakfast',title:'Café'};
  const responses=await Promise.all([send(DB,`${path}/actions`,{revision:0,action},owner.token),send(DB,`${path}/actions`,{revision:0,action:{...action,title:'Leche'}},guest.token)]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
  const snapshot=await(await send(DB,path,null,owner.token)).json();const p=snapshot.state.meals.find(m=>m.id==='1-breakfast').proposals[0];assert.equal(snapshot.revision,1);const other=p.owner==='f1'?guest.token:owner.token;
  // Coordination can edit everything; use an ordinary third-family session for the ownership check.
  const third=await(await send(DB,`${path}/join`,{key:owner.inviteKey,familyId:'f3'})).json();
  assert.equal((await send(DB,`${path}/actions`,{revision:1,action:{type:'delete',mealId:'1-breakfast',proposalId:p.id,asFamily:p.owner}},third.token)).status,403);
  assert.equal((await send(DB,path,null,'a'.repeat(64))).status,401);DB.close();
});
test('Una familia cuenta una vez en las preferencias y los grupos están aislados',async()=>{
  const {DB,owner,guest,path}=await setup();let d=await(await send(DB,`${path}/actions`,{revision:0,action:{type:'add',mealId:'2-dinner',course:'postre',title:'Fruta'}},owner.token)).json();const p=d.state.meals.find(m=>m.id==='2-dinner').proposals[0];
  for(let i=0;i<3;i++)d=await(await send(DB,`${path}/actions`,{revision:d.revision,action:{type:'vote',mealId:'2-dinner',proposalId:p.id}},guest.token)).json();assert.deepEqual(d.state.meals.find(m=>m.id==='2-dinner').proposals[0].votes,['f2']);
  const another=await(await send(DB,'/api/groups',{})).json();assert.equal((await send(DB,`/api/groups/${another.roomId}`,null,guest.token)).status,401);assert.equal((await send(DB,`${path}/join`,{key:another.inviteKey,familyId:'f1'})).status,403);DB.close();
});
