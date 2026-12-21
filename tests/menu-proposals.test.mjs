import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';
import * as model from '../worker/model.js';
import {api} from '../worker/api.js';
import {database} from '../scripts/sqlite-adapter.mjs';

const source=(await readFile(new URL('../public/app.js',import.meta.url),'utf8'))
  .replace(/^import .*;\n/gm,'').replace(/^init\(\);setInterval.*$/m,'');
const item=(id,text,excluded=false)=>({id,text,excluded});
function setup(){
  const group=model.newGroup(),handlers=new Map(),nodes=new Map(),panels=[];
  const app={setAttribute(){},querySelectorAll:()=>[]};
  nodes.set('#app',app);nodes.set('#modal',{open:false});
  const context=createContext({...model,group,AbortController,
    setTimeout:()=>0,clearTimeout(){},createMenuTutorial:()=>({isOpen:()=>false}),
    document:{querySelector:s=>nodes.get(s),querySelectorAll:s=>s==='.course-proposals'?panels:[],addEventListener:(type,fn)=>handlers.set(type,fn)},
    window:{addEventListener(){},scrollTo(){}}});
  runInContext(source,context);
  const run=code=>runInContext(code,context);
  const snapshot=()=>run("state=familySnapshot(group,{familyId:'f1'});statistics=statisticsSnapshot(group,{familyId:'f1'});revision=statisticsRevision=1;access={token:'session',roomId:'room'}");
  snapshot();
  function panel(meal='31-dinner',course='aperitivos'){
    const form={dataset:{meal}},section={dataset:{course}},content={innerHTML:''};
    const toggle={dataset:{do:'course-proposals'},setAttribute(k,v){this[k]=v;},closest:s=>s==='.dish-course'?section:s==='#meal-form'?form:null};
    section.querySelector=()=>toggle;
    const node={dataset:{meal,course},hidden:true,closest:()=>section,querySelector:()=>content};
    panels.push(node);return {node,content,toggle,form};
  }
  return {group,app,nodes,panels,context,run,snapshot,panel,
    save:(family,meal,items)=>{model.applyAction(group,{type:'setMeal',mealId:meal,expectedVersion:group.preferences[family][meal].version,fields:{},items},{familyId:family});snapshot();},
    click:target=>handlers.get('click')({target:{closest:()=>target},preventDefault(){}})};
}

test('Las otras propuestas respetan cada turno y apartado; excluyen filas propias, tachadas y ejemplos, y unifican duplicados',()=>{
  const h=setup();
  for(const meal of h.group.meals)for(const course of model.coursesForMeal(meal)){
    h.save('f1',meal.id,{[course]:[item('mine','Solo mi familia')]});
    h.save('f2',meal.id,{[course]:[item('a','Croquetas'),item('b','Pan'),item('c','Tachado',true),item('demo-example','Ejemplo')]});
    h.save('f3',meal.id,{[course]:[item('d','  CROQUÉTAS ')]});
    h.context.mealId=meal.id;h.context.course=course;
    const rows=h.run('otherCourseProposals(mealId,course)');
    assert.deepEqual(Array.from(rows,r=>r.item.text),['Croquetas','Pan']);
    assert.deepEqual(Array.from(rows,r=>r.item.votes),[2,1]);
    assert.ok(rows.every(r=>r.familyId!=='f1'));
    const html=h.run('courseProposalsContent(course,mealId)');
    assert.doesNotMatch(html,/Solo mi familia|Tachado|Ejemplo|Familia [14]/);
    assert.match(html,/<small class="dish-attribution">Familia 2, Familia 3<\/small>/);
    assert.match(html,/<span>Pan<\/span><small class="dish-attribution">Familia 2<\/small>/);
    assert.ok(html.includes(`data-meal="${meal.id}"`));assert.ok(html.includes(`data-course="${course}"`));
    h.save('f2',meal.id,{[course]:[]});h.save('f3',meal.id,{[course]:[]});
    assert.equal(h.run('otherCourseProposals(mealId,course).length'),0);
    assert.match(h.run('courseProposalsContent(course,mealId)'),/Todavía no hay propuestas de otras familias/);
  }
});

test('El desplegable aparece también con un menú lleno y no pierde los platos, las notas ni el estado de otros turnos',async()=>{
  const h=setup(),a=h.panel(),b=h.panel('1-dinner');
  h.save('f1','31-dinner',{aperitivos:[item('own','Paté')]});
  h.save('f2','31-dinner',{aperitivos:[item('a','Nachos')]});
  h.run("drafts.set('31-dinner',{dirty:true,items:{aperitivos:[{id:'own',text:'Paté casero',excluded:false}]},fields:{notes:'Pendiente'}})");
  const html=h.run("mealForm(state.meals.find(m=>m.id==='31-dinner'))");
  assert.match(html,/No hay propuestas/);assert.match(html,/Paté casero/);assert.match(html,/Pendiente/);
  assert.match(html,/id="course-aperitivos">Tus aperitivos<\/span>/);
  assert.ok(html.indexOf('class="course-proposals"')>html.indexOf('+ Añadir plato'));
  h.run('updateCourseProposals()');
  assert.equal(a.node.hidden,false);assert.equal(a.toggle['aria-expanded'],'true');
  assert.equal(a.toggle.textContent,'Ocultar propuestas');assert.match(a.content.innerHTML,/Nachos/);
  assert.equal(b.node.hidden,true);
  assert.equal(b.toggle.textContent,'No hay propuestas');
  await h.click(a.toggle);assert.equal(a.node.hidden,true);
  assert.equal(a.toggle.textContent,'Ver otras propuestas');
  await h.click(b.toggle);assert.equal(b.node.hidden,false);assert.equal(a.node.hidden,true);
  h.save('f3','31-dinner',{aperitivos:[item('new','Queso')]});
  h.run('updateCourseProposals()');assert.equal(a.node.hidden,true);
  h.save('f2','31-dinner',{aperitivos:[]});h.save('f3','31-dinner',{aperitivos:[]});
  h.run('updateCourseProposals()');assert.equal(a.toggle.textContent,'No hay propuestas');
  assert.equal(h.run("drafts.get('31-dinner').fields.notes"),'Pendiente');
  assert.equal(h.app.innerHTML,undefined);
});

test('Cargar, fallar y reintentar actualiza solo las propuestas y mantiene abierto el apartado',async()=>{
  const h=setup(),p=h.panel();
  h.run("statistics=null;proposalPanels.add('31-dinner:aperitivos');request=async()=>{throw new Error('Offline')};updateCourseProposals()");
  assert.match(p.content.innerHTML,/Cargando/);
  await h.run('loadMenuHints()');assert.match(p.content.innerHTML,/No se han podido cargar/);
  assert.match(p.content.innerHTML,/Reintentar/);assert.equal(p.node.hidden,false);
  h.save('f2','31-dinner',{aperitivos:[item('a','Croquetas')]});
  h.context.data={statistics:model.statisticsSnapshot(h.group,{familyId:'f1'}),revision:2};
  h.run('statistics=null;request=async()=>data');
  await h.click({dataset:{do:'retry-proposals'},closest:()=>null});
  assert.match(p.content.innerHTML,/Croquetas/);assert.doesNotMatch(p.content.innerHTML,/No se han podido/);
  assert.equal(p.node.hidden,false);assert.equal(h.run('view'),'menu');assert.equal(h.app.innerHTML,undefined);
});

test('Votar y retirar el voto usa la API real, conserva los borradores y comparte los recuentos con la vista general',async()=>{
  const DB=database(),h=setup();
  try{
    const call=async(path,body,token)=>{
      const response=await api(new Request(`https://test.local${path}`,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});
      const data=await response.json();if(!response.ok)throw Object.assign(new Error(data.error),{status:response.status});return data;
    };
    const owner=await call('/api/groups',{}),path=`/api/groups/${owner.roomId}`;
    const guest=await call(path+'/access',{familyId:'f2'},owner.token);
    await call(path+'/actions',{action:{type:'setMeal',mealId:'31-dinner',expectedVersion:0,fields:{},items:{aperitivos:[item('a','Nachos')]}}},guest.token);
    h.context.owner={...await call(path,null,owner.token),roomId:owner.roomId,token:owner.token};
    h.context.shared=await call(path+'/statistics',null,owner.token);
    h.context.request=(url,body)=>call(url,body,owner.token);
    h.run("access={roomId:owner.roomId,token:owner.token};accept(owner);statistics=shared.statistics;statisticsRevision=shared.revision;proposalPanels.add('31-dinner:aperitivos');drafts.set('31-dinner',{dirty:true,fields:{notes:'Sin guardar'},items:{aperitivos:[{id:'mine',text:'Idea pendiente',excluded:false}]}})");
    const p=h.panel();h.run('toast=message=>{throw new Error(message)}');
    for(const voted of [true,false]){
      const target={dataset:{do:'vote',meal:'31-dinner',course:'aperitivos',family:'f2',item:'a',name:'Nachos'},getAttribute:()=>String(!voted),closest:s=>s==='.course-proposals'?p.node:null};
      await h.click(target);
      const shared=await call(path+'/statistics',null,guest.token);
      const actual=shared.statistics.meals[0].families[1].items.aperitivos[0];
      assert.equal(actual.votes,voted?2:1);
      assert.equal(h.run("otherCourseProposals('31-dinner','aperitivos')[0].item.voted"),voted);
      assert.match(p.content.innerHTML,new RegExp(`aria-pressed="${voted}"`));
      assert.equal(h.run("drafts.get('31-dinner').fields.notes"),'Sin guardar');
      assert.equal(h.run("drafts.get('31-dinner').items.aperitivos[0].text"),'Idea pendiente');
      assert.equal(h.run('view'),'menu');assert.equal(h.app.innerHTML,undefined);assert.equal(p.node.hidden,false);
    }
  }finally{DB.close();}
});

test('Un plato que también figura en el menú guardado conserva su apoyo automático sin duplicarlo',()=>{
  const h=setup();
  for(const family of ['f1','f2'])h.save(family,'31-dinner',{aperitivos:[item('a','Nachos')]});
  const rows=h.run("otherCourseProposals('31-dinner','aperitivos')");
  assert.equal(rows.length,1);assert.equal(rows[0].item.votes,2);assert.equal(rows[0].item.proposed,true);
  assert.match(h.run("courseProposalsContent('aperitivos','31-dinner')"),/disabled[^>]+aria-label="Tu menú ya apoya/);
  assert.match(h.run("courseProposalsContent('aperitivos','31-dinner')"),/<span class="family-attribution-own">Familia 1<\/span>, Familia 2/);
});

test('El menú sin tachado conserva los platos activos y no reactiva los que ya estaban descartados',()=>{
  const h=setup();
  h.save('f1','31-dinner',{postre:[item('active','Flan'),item('old','Macedonia',true)]});
  const before=JSON.stringify(h.group);
  const html=h.run("mealForm(state.meals.find(meal=>meal.id==='31-dinner'))");
  assert.match(html,/Flan/);assert.match(html,/Borrar plato: Flan/);
  assert.doesNotMatch(html,/Macedonia|dish-toggle|toggle-dish|Tacha|class="dish-row excluded"/);
  assert.equal(JSON.stringify(h.group),before,'Mostrar el menú no modifica los platos guardados.');
  const form={dataset:{meal:'31-dinner'},elements:{namedItem:()=>({value:'Nota conservada'})},querySelectorAll:()=>[
    {dataset:{course:'postre'},querySelectorAll:()=>[{dataset:{item:'active'},querySelector:selector=>{
      assert.equal(selector,'.dish-text');return {value:'Flan casero'};
    }}]}
  ]};
  h.context.form=form;h.run('capture(form)');
  const draft=h.run("drafts.get('31-dinner')");
  assert.equal(draft.items.postre.length,1);assert.equal(draft.items.postre[0].excluded,false);
  model.applyAction(h.group,{type:'setMeal',mealId:'31-dinner',expectedVersion:draft.baseVersion,fields:draft.fields,items:JSON.parse(JSON.stringify(draft.items))},{familyId:'f1'});
  assert.deepEqual(h.group.preferences.f1['31-dinner'].items.postre,[item('active','Flan casero')]);
  assert.equal(h.group.preferences.f1['31-dinner'].fields.notes,'Nota conservada');
  assert.doesNotMatch(JSON.stringify(model.statisticsSnapshot(h.group,{familyId:'f1'})),/Macedonia/);
});
