import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../worker/api.js';
import {upgradeState,newGroup,applyAction,DEFAULT_MENUS} from '../worker/model.js';
import {database} from '../scripts/sqlite-adapter.mjs';
const send=(DB,path,body,token)=>api(new Request(`https://menu.test${path}`,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});
async function setup(){const DB=database();const created=await send(DB,'/api/groups',{names:['Silván','Familia B','Familia C','Familia D']});assert.equal(created.status,201);const owner=await created.json(),path=`/api/groups/${owner.roomId}`;const access=await send(DB,`${path}/access`,{familyId:'f2'},owner.token);assert.equal(access.status,201);return {DB,owner,guest:await access.json(),path};}
const edit=(mealId,value,expectedVersion=0,extra={})=>({action:{type:'setMeal',mealId,expectedVersion,fields:mealId.endsWith('breakfast')?{breakfast:value}:{aperitivos:value},...extra}});
test('Ocho menús iniciales editables: 3 desayunos, 2 comidas y 3 cenas; el 3 solo desayuno',async()=>{const {DB,owner}=await setup();assert.equal(owner.state.meals.length,8);for(const type of ['breakfast','lunch','dinner'])assert.equal(owner.state.meals.filter(m=>m.type===type).length,type==='lunch'?2:3);assert.equal(owner.state.meals.filter(m=>m.day==='3').length,1);assert.ok(owner.state.meals.every(m=>m.type==='breakfast'?!!m.fields.breakfast:['aperitivos','primero','segundo','postre'].every(c=>!!m.fields[c])));DB.close();});
test('Cada familia guarda y recibe únicamente sus preferencias',async()=>{const {DB,owner,guest,path}=await setup();let response=await send(DB,`${path}/actions`,edit('31-dinner','Solo familia B'),guest.token);assert.equal(response.status,200);assert.equal((await response.json()).state.meals[0].fields.aperitivos,'Solo familia B');const own=await(await send(DB,path,null,owner.token)).json();assert.deepEqual(own.state.meals[0].fields,DEFAULT_MENUS['31-dinner']);assert.ok(!JSON.stringify(own).includes('Solo familia B'));assert.equal(own.state.family.id,'f1');const theirs=await(await send(DB,path,null,guest.token)).json();assert.equal(theirs.state.family.id,'f2');assert.equal(theirs.state.familyDirectory,undefined);assert.equal(theirs.state.families,undefined);DB.close();});
test('La API impide suplantar otra familia, incluso desde coordinación',async()=>{const {DB,owner,guest,path}=await setup();for(const token of [owner.token,guest.token]){assert.equal((await send(DB,`${path}/actions`,edit('31-dinner','No debe guardarse',0,{familyId:'f3'}),token)).status,403);assert.equal((await send(DB,`${path}/actions`,edit('31-dinner','No debe guardarse',0,{asFamily:'f3'}),token)).status,403);}assert.equal((await send(DB,`${path}/access`,{familyId:'f3'},guest.token)).status,403);assert.equal((await send(DB,`${path}/join`,{key:'a'.repeat(64),familyId:'f1'})).status,410);DB.close();});
test('Las familias editan a la vez sin pisarse; la misma familia recibe conflicto',async()=>{const {DB,owner,guest,path}=await setup();const results=await Promise.all([send(DB,`${path}/actions`,edit('31-dinner','Familia A'),owner.token),send(DB,`${path}/actions`,edit('31-dinner','Familia B'),guest.token)]);assert.deepEqual(results.map(r=>r.status),[200,200]);for(const [token,value]of[[owner.token,'Familia A'],[guest.token,'Familia B']])assert.equal((await(await send(DB,path,null,token)).json()).state.meals[0].fields.aperitivos,value);assert.equal((await send(DB,`${path}/actions`,edit('31-dinner','Edición antigua',0),owner.token)).status,409);assert.equal((await send(DB,`${path}/actions`,edit('31-dinner','Cambio explícito',1),owner.token)).status,200);DB.close();});
test('Se conservan los textos anteriores y no se exponen propuestas, votos o comentarios',()=>{const legacy={families:[{id:'f1',name:'A'},{id:'f2',name:'B'}],meals:[{id:'31-dinner',type:'lunch',name:'Recepción',proposals:[{owner:'f1',course:'aperitivos',title:'Tomate',notes:'Sin sal'},{owner:'f2',course:'aperitivos',title:'Queso'}]}]};const migrated=upgradeState(legacy);assert.equal(migrated.preferences.f1['31-dinner'].fields.aperitivos,'Tomate');assert.equal(migrated.preferences.f1['31-dinner'].fields.notes,'Sin sal');assert.equal(migrated.preferences.f2['31-dinner'].fields.aperitivos,'Queso');});
test('Los accesos antiguos de invitados quedan cerrados y se mantienen los del creador',async()=>{const {DB,owner,path}=await setup();await DB.prepare('UPDATE hm_sessions SET access_version = 1').run();assert.equal((await send(DB,path,null,owner.token)).status,200);const issued=await(await send(DB,`${path}/access`,{familyId:'f3'},owner.token)).json();await DB.prepare('UPDATE hm_sessions SET access_version = 1 WHERE family_id = ?').bind('f3').run();assert.equal((await send(DB,path,null,issued.token)).status,401);DB.close();});
test('Perfil privado y aislamiento entre grupos; no se crean turnos fuera de estancia',async()=>{const {DB,owner,guest,path}=await setup();assert.equal((await send(DB,`${path}/actions`,{action:{type:'family',familyId:'f1',name:'Suplantado',adults:1,children:0,expectedVersion:0}},guest.token)).status,403);assert.equal((await send(DB,`${path}/actions`,edit('3-lunch','No corresponde'),owner.token)).status,404);const another=await(await send(DB,'/api/groups',{})).json();assert.equal((await send(DB,`/api/groups/${another.roomId}`,null,guest.token)).status,401);assert.equal((await send(DB,path,null,'a'.repeat(64))).status,401);DB.close();});
test('GitHub Pages puede usar la API con su token; otros orígenes están rechazados',async()=>{
  const {DB,owner,path}=await setup();
  const preflight=await api(new Request(`https://menu.test${path}`,{method:'OPTIONS',headers:{Origin:'https://gs1lvan.github.io','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'}}),{DB});
  assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),'https://gs1lvan.github.io');
  const read=await api(new Request(`https://menu.test${path}`,{headers:{Origin:'https://gs1lvan.github.io',Authorization:`Bearer ${owner.token}`}}),{DB});
  assert.equal(read.status,200);assert.equal(read.headers.get('Access-Control-Allow-Origin'),'https://gs1lvan.github.io');
  const rejected=await api(new Request(`https://menu.test${path}`,{headers:{Origin:'https://other.invalid',Authorization:`Bearer ${owner.token}`}}),{DB});assert.equal(rejected.status,403);assert.equal(rejected.headers.get('Access-Control-Allow-Origin'),null);DB.close();
});

test('Los menús iniciales se pueden editar por familia sin cambiar los de las demás',()=>{
  const state=newGroup();
  assert.equal(Object.keys(DEFAULT_MENUS).length,9);
  applyAction(state,{type:'setMeal',mealId:'31-dinner',expectedVersion:0,fields:{aperitivos:'Aceitunas propias',primero:'Gazpacho',segundo:'Pasta',postre:'Manzana'}},{familyId:'f1',admin:true});
  assert.equal(state.preferences.f1['31-dinner'].fields.segundo,'Pasta');
  assert.equal(state.preferences.f2['31-dinner'].fields.segundo,DEFAULT_MENUS['31-dinner'].segundo);
});
test('Actualizar los menús iniciales conserva los cambios guardados y los campos vaciados a propósito',()=>{
  const state=newGroup();
  state.preferences.f1['31-dinner']={fields:{aperitivos:'Mi elección',primero:'',segundo:'',postre:'',notes:''},version:2};
  state.preferences.f2['31-dinner']={fields:{},version:0};
  upgradeState(state);
  assert.equal(state.preferences.f1['31-dinner'].fields.aperitivos,'Mi elección');
  assert.equal(state.preferences.f1['31-dinner'].fields.segundo,'');
  assert.deepEqual(state.preferences.f2['31-dinner'].fields,DEFAULT_MENUS['31-dinner']);
  const once=JSON.stringify(state);upgradeState(state);assert.equal(JSON.stringify(state),once);
});

