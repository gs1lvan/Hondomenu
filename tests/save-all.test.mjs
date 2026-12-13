import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';
import {api} from '../worker/api.js';
import {shoppingDays,courseWinners,shoppingChoice} from '../public/shopping.js';
import {DAYS,COURSES,coursesForMeal,itemsFromText,normalizedDish} from '../worker/model.js';
import {database} from '../scripts/sqlite-adapter.mjs';

// Run the actual input and submit handlers against the real API and an isolated DB.
// Only the DOM, tutorial and boot sequence are replaced in this harness.
const source=(await readFile(new URL('../public/app.js',import.meta.url),'utf8'))
  .replace(/^import .*;\n/gm,'').replace(/^init\(\);setInterval.*$/m,'');
async function setup(){
  const DB=database(),handlers=new Map(),nodes=new Map();
  const node=()=>({textContent:'',classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){}});
  for(const id of ['#modal','#app','#save-state','#meal-message','#form-error','#toast'])nodes.set(id,node());
  const call=(path,body,token)=>api(new Request(`https://test.local${path}`,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});
  const owner=await(await call('/api/groups',{})).json(),path=`/api/groups/${owner.roomId}`;
  const requests=[],messages=[];let failMeal=null;
  const context=createContext({DAYS,COURSES,coursesForMeal,itemsFromText,normalizedDish,shoppingDays,courseWinners,shoppingChoice,API_BASE:'https://test.local',
    document:{querySelector:s=>nodes.get(s),querySelectorAll:()=>[],addEventListener:(type,fn)=>handlers.set(type,fn),hidden:false},
    window:{addEventListener:(type,fn)=>handlers.set(type,fn)},createMenuTutorial:()=>({isOpen:()=>false}),setTimeout:()=>0,clearTimeout(){},
    FormData:class{},fetch:async(url,init)=>{
      const body=init.body?JSON.parse(init.body):null;
      if(body?.action?.type==='setMeal'){
        requests.push(body.action.mealId);
        if(body.action.mealId===failMeal){failMeal=null;throw new Error('Offline');}
      }
      return call(new URL(url).pathname,body,owner.token);
    },owner,messages});
  runInContext(source,context);
  runInContext('access={roomId:owner.roomId,token:owner.token};accept(owner);render=()=>{};toast=message=>messages.push(message);',context);
  function edit(mealId,{notes=`Nota ${mealId}`,clear=false}={}){
    const meal=owner.state.meals.find(m=>m.id===mealId),submit={disabled:false},sections=coursesForMeal(meal).map(course=>({dataset:{course},querySelectorAll:()=>clear?[]:[{dataset:{item:`test-${course}`},querySelector:selector=>selector==='.dish-text'?{value:`Plato ${mealId} ${course}`}:{getAttribute:()=>course==='aperitivos'?'true':'false'}}]}));
    const form={id:'meal-form',dataset:{meal:mealId},elements:{namedItem:()=>({value:notes})},querySelectorAll:()=>sections,querySelector:()=>submit};
    handlers.get('input')({target:{closest:()=>form,matches:()=>false}});
    return form;
  }
  return {DB,context,requests,messages,nodes,edit,fail:mealId=>{failMeal=mealId;},
    submit:form=>handlers.get('submit')({preventDefault(){},target:form}),
    read:async()=> (await(await call(path,null,owner.token)).json()).state,
    conflict:mealId=>call(`${path}/actions`,{action:{type:'setMeal',mealId,expectedVersion:0,fields:{notes:'Otro dispositivo'}}},owner.token),
    pending:()=>runInContext('[...drafts.keys()]',context),
    warned:()=>{let warned=false;handlers.get('beforeunload')({preventDefault(){warned=true;}});return warned;}};
}

test('Una pulsación guarda los nueve menús y sus notas, incluidos apartados vaciados y platos tachados',async()=>{
  const h=await setup();try{
    let form;for(const day of DAYS)for(const [type,name] of day.meals)if(name)form=h.edit(`${day.id}-${type}`,{clear:day.id==='3'});
    assert.equal(h.warned(),true);
    await h.submit(form);
    const state=await h.read();assert.equal(h.requests.length,9);
    for(const meal of state.meals){
      assert.equal(meal.fields.notes,`Nota ${meal.id}`);
      if(meal.day==='3')assert.deepEqual(meal.items.breakfast,[]);
      else for(const course of coursesForMeal(meal))assert.equal(meal.items[course][0].text,`Plato ${meal.id} ${course}`);
      if(meal.type!=='breakfast')assert.equal(meal.items.aperitivos[0].excluded,true);
    }
    assert.equal(h.pending().length,0);assert.equal(h.warned(),false);
    assert.equal(h.messages.at(-1),'Todos vuestros menús están guardados');
  }finally{h.DB.close();}
});

test('Un fallo conserva los menús pendientes y reintentar no vuelve a enviar los ya guardados',async()=>{
  const h=await setup();try{
    h.edit('31-lunch');h.edit('1-dinner');const form=h.edit('3-breakfast');h.fail('1-dinner');
    await h.submit(form);
    assert.equal((await h.read()).meals.find(m=>m.id==='31-lunch').fields.notes,'Nota 31-lunch');
    assert.equal(JSON.stringify(h.pending()),JSON.stringify(['1-dinner','3-breakfast']));
    assert.match(h.nodes.get('#form-error').textContent,/Quedan menús sin guardar.*1 de enero · Cena/);
    assert.equal(h.messages.length,0);assert.equal(h.warned(),true);assert.equal(h.nodes.get('#app').inert,false);
    await h.submit(form);
    assert.deepEqual(h.requests,['31-lunch','1-dinner','1-dinner','3-breakfast']);
    assert.equal(h.pending().length,0);assert.equal(h.warned(),false);
    assert.equal((await h.read()).meals.find(m=>m.id==='3-breakfast').fields.notes,'Nota 3-breakfast');
  }finally{h.DB.close();}
});

test('Un conflicto en un menú oculto conserva el borrador y permite guardar los pendientes al reintentar',async()=>{
  const h=await setup();try{
    h.edit('31-lunch');h.edit('1-dinner');const form=h.edit('3-breakfast');
    assert.equal((await h.conflict('1-dinner')).status,200);
    await h.submit(form);
    assert.match(h.nodes.get('#form-error').textContent,/Quedan menús sin guardar.*1 de enero · Cena/);
    assert.equal(h.pending().length,2);assert.equal(h.messages.length,0);
    await h.submit(form);
    assert.equal(h.pending().length,0);
    assert.equal((await h.read()).meals.find(m=>m.id==='1-dinner').fields.notes,'Nota 1-dinner');
    assert.equal(h.requests.filter(id=>id==='31-lunch').length,1);
  }finally{h.DB.close();}
});

test('Guardar todo envía un traslado en una sola revisión y descarta las estadísticas antiguas',async()=>{
 const h=await setup();try{
   const first=h.edit('31-lunch');
   await h.submit(first);
   const rev=runInContext('revision',h.context);
   h.edit('1-dinner');
   runInContext("statistics={meals:[]};statisticsRevision=revision;drafts.get('1-dinner').items.segundo[0].text='Plato 31-lunch segundo'",h.context);
   const source=h.edit('31-lunch',{clear:true});
   await h.submit(source);
   assert.equal(runInContext('revision',h.context),rev+1);
   assert.equal(runInContext('statistics',h.context),null);
   assert.equal(h.pending().length,0);
   const saved=await h.read();
   assert.equal(saved.meals.find(m=>m.id==='1-dinner').items.segundo[0].text,'Plato 31-lunch segundo');
   assert.equal(saved.meals.find(m=>m.id==='31-lunch').items.segundo.length,0);
 }finally{h.DB.close();}
});

test('Cada apertura vacía la vista y descarta respuestas de una apertura anterior',async()=>{
 const h=await setup();
 try{
  Object.assign(h.context,{AbortController,window:{scrollTo(){}}});
  const run=code=>runInContext(code,h.context);
  run("globalThis.queue=[];statistics={old:true};request=()=>new Promise(resolve=>queue.push(resolve))");
  const first=run('openVoting()');
  assert.equal(run('statistics'),null);
  const second=run('openVoting()');
  assert.equal(run('queue.length'),2);
  run("queue[1]({revision:2,statistics:{meals:[]}})");await second;
  run("queue[0]({revision:2,statistics:{old:true}})");await first;
  assert.equal(run('statistics.meals.length'),0);
 }finally{h.DB.close();}
});
