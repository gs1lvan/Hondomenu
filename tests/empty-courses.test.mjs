import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';
import * as model from '../worker/model.js';

const source=(await readFile(new URL('../public/app.js',import.meta.url),'utf8'))
  .replace(/^import .*;\n/gm,'').replace(/^init\(\);setInterval.*$/m,'');
const item=(text,excluded=false)=>({id:'chosen-dish',text,excluded});
function setup(){
  const group=model.newGroup(),handlers=new Map(),nodes=new Map();
  const app={setAttribute(){},querySelectorAll:()=>[]};
  nodes.set('#app',app);nodes.set('#modal',{open:false});
  const context=createContext({...model,group,AbortController,
    setTimeout:()=>0,clearTimeout(){},createMenuTutorial:()=>({isOpen:()=>false}),
    document:{querySelector:s=>nodes.get(s),querySelectorAll:()=>[],addEventListener:(type,fn)=>handlers.set(type,fn)},
    window:{addEventListener(){},scrollTo(){}}});
  runInContext(source,context);
  const run=code=>runInContext(code,context);
  const snapshot=()=>run("state=familySnapshot(group,{familyId:'f1'});statistics=statisticsSnapshot(group,{familyId:'f1'});revision=statisticsRevision=1;access={token:'session',roomId:'room'};");
  snapshot();
  return {group,app,nodes,handlers,context,run,snapshot,
    hint:(course='aperitivos',mealId='1-dinner',items=[])=>{
      context.testItems=items;context.testCourse=course;context.testMeal=mealId;
      return run('emptyCourseHint(testCourse,testMeal,testItems)');
    }};
}

test('Cada apartado vacío ofrece las propuestas reales de otra familia en su día y turno',()=>{
  const h=setup();
  for(const meal of h.group.meals)for(const course of model.coursesForMeal(meal)){
    h.group.preferences.f2[meal.id].items[course]=[item('Mi propuesta')];h.snapshot();
    const hint=h.hint(course,meal.id);
    assert.match(hint,/Añade los platos que más te gustan\./);
    assert.match(hint,/Si no se te ocurre nada, que sepas que alguien ya ha pensado en algo/);
    assert.match(hint,/<a href="#voting-dishes"[^>]+>ver platos para votar<\/a>/);
    assert.ok(hint.includes(`data-meal="${meal.id}" data-course="${course}"`));
    assert.equal(h.hint(course,meal.id,[item('Ya he elegido')]),'');
    assert.equal(h.hint(course,meal.id,[item('Descartado',true)]),'');
    assert.match(h.hint(course,meal.id,[item('  ')]),/ver platos para votar/);
    h.group.preferences.f2[meal.id].items[course]=[];
  }
});

test('No anuncia ideas por sugerencias iniciales, ejemplos, tachados, otros apartados o la propia familia',()=>{
  const h=setup(),hint=()=>h.hint();
  assert.doesNotMatch(hint(),/ver platos para votar/);
  h.group.preferences.f1['1-dinner'].items.aperitivos=[item('Solo mi familia')];
  h.group.preferences.f2['1-lunch'].items.aperitivos=[item('Otro turno')];
  h.group.preferences.f2['2-dinner'].items.aperitivos=[item('Otro día')];
  h.group.preferences.f2['1-dinner'].items.primero=[item('Otro apartado')];
  for(const rows of [[item('Tachado',true)],[item(' ')],[{...item('Ejemplo'),id:'demo-example'}]]){
    h.group.preferences.f2['1-dinner'].items.aperitivos=rows;h.snapshot();
    assert.doesNotMatch(hint(),/ver platos para votar/);
  }
  h.group.preferences.f2['1-dinner'].items.aperitivos=[item('Propuesta activa')];h.snapshot();
  assert.match(hint(),/ver platos para votar/);
  h.run('revision++');assert.doesNotMatch(hint(),/ver platos para votar/);
});

test('El aviso se actualiza sin sustituir el formulario, el foco ni los borradores',()=>{
  const h=setup(),slot={innerHTML:''},input={value:''};
  const section={dataset:{course:'aperitivos'},querySelectorAll:()=>[input],querySelector:()=>slot};
  h.nodes.set('#meal-form',{dataset:{meal:'1-dinner'},querySelectorAll:()=>[section]});
  h.group.preferences.f2['1-dinner'].items.aperitivos=[item('Queso')];h.snapshot();
  h.run("drafts.set('1-dinner',{dirty:true,fields:{notes:'Pendiente'}});updateEmptyCourseHints()");
  assert.match(slot.innerHTML,/ver platos para votar/);
  input.value='Mi plato';h.run('updateEmptyCourseHints()');assert.equal(slot.innerHTML,'');
  input.value='';h.run('updateEmptyCourseHints()');assert.match(slot.innerHTML,/ver platos para votar/);
  h.group.preferences.f2['1-dinner'].items.aperitivos=[];h.snapshot();h.run('updateEmptyCourseHints()');
  assert.equal(slot.innerHTML,'');
  assert.equal(h.run("drafts.get('1-dinner').fields.notes"),'Pendiente');
  assert.equal(input.value,'');assert.equal(h.app.innerHTML,undefined);
});

test('La consulta de ideas se comparte entre renderizados y permite reintentar si falla',async()=>{
  const h=setup();
  h.context.data={revision:1,statistics:model.statisticsSnapshot(h.group,{familyId:'f1'})};
  h.run('statistics=null;globalThis.requests=0;request=()=>{requests++;return new Promise(resolve=>globalThis.resolveRequest=resolve)}');
  const first=h.run('loadMenuHints()'),second=h.run('loadMenuHints()');
  assert.equal(h.run('requests'),1);
  h.run('resolveRequest(data)');await Promise.all([first,second]);
  await h.run('loadMenuHints()');assert.equal(h.run('requests'),1);
  h.run('statistics=null;request=()=>{requests++;return Promise.reject(new Error("Offline"))}');
  await h.run('loadMenuHints()');await h.run('loadMenuHints()');
  assert.equal(h.run('requests'),3);assert.equal(h.run('state.family.id'),'f1');
});

test('El enlace abre los platos del mismo día, enfoca su apartado y conserva los cambios pendientes',async()=>{
  const h=setup();let focused=false,scrolled=false,prevented=false;
  const destination={meal:'1-dinner',course:'aperitivos'};
  const row={dataset:destination,focus(){focused=true;},scrollIntoView(){scrolled=true;}};
  h.app.querySelectorAll=()=>[row];
  h.group.preferences.f2['1-dinner'].items.aperitivos=[item('Queso')];h.snapshot();
  h.context.data={revision:1,statistics:model.statisticsSnapshot(h.group,{familyId:'f1'})};
  h.run("day='1';mealType='dinner';drafts.set('1-dinner',{dirty:true,fields:{notes:'Sin guardar'}});request=async()=>data");
  const link={dataset:{do:'statistics',...destination},closest:()=>null};
  await h.handlers.get('click')({target:{closest:()=>link},preventDefault(){prevented=true;}});
  assert.equal(prevented,true);assert.equal(h.run('view'),'statistics');assert.equal(h.run('day'),'1');
  assert.equal(focused,true);assert.equal(scrolled,true);
  assert.match(h.app.innerHTML,/data-meal="1-dinner" data-course="aperitivos"/);
  assert.equal(h.run("drafts.get('1-dinner').fields.notes"),'Sin guardar');
});
