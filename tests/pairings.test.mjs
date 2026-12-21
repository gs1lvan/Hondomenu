import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGroup,upgradeState,coursesForMeal,applyAction,familySnapshot,statisticsSnapshot} from '../worker/model.js';
test('Maridajes aparece vacío en comidas y cenas, y no está disponible en desayunos',()=>{
 const state=newGroup();
 for(const meal of state.meals){
  const breakfast=meal.type==='breakfast';assert.equal(coursesForMeal(meal).includes('maridajes'),!breakfast);
  for(const family of state.families)assert.deepEqual(state.preferences[family.id][meal.id].items.maridajes,breakfast?undefined:[]);
 }
 assert.throws(()=>applyAction(state,{type:'setMeal',mealId:'1-breakfast',expectedVersion:0,fields:{breakfast:'Café',maridajes:'No permitido'}},{familyId:'f1'}),e=>e.status===400);
});
test('Se guarda, recupera y vota un maridaje con los mismos permisos que los platos',()=>{
 const state=newGroup();
 applyAction(state,{type:'setMeal',mealId:'31-dinner',expectedVersion:0,fields:{notes:'Nota'},items:{maridajes:[{id:'drink-1',text:'Agua con limón',excluded:false}]}},{familyId:'f1'});
 assert.equal(familySnapshot(state,{familyId:'f1'}).meals[0].fields.maridajes,'Agua con limón');
 applyAction(state,{type:'voteDish',mealId:'31-dinner',targetFamilyId:'f1',course:'maridajes',itemId:'drink-1',voted:true},{familyId:'f2'});
 assert.equal(statisticsSnapshot(state,{familyId:'f2'}).meals[0].families[0].items.maridajes[0].votes,2);
 assert.throws(()=>applyAction(state,{type:'setMeal',familyId:'f1',mealId:'31-dinner',expectedVersion:1,fields:{},items:{}},{familyId:'f2'}),e=>e.status===403);
});
test('Actualizar un menú desde un cliente anterior conserva los maridajes; vaciarlos expresamente los borra',()=>{
 const state=newGroup();
 applyAction(state,{type:'setMeal',mealId:'31-dinner',expectedVersion:0,fields:{},items:{maridajes:[{id:'drink-1',text:'Agua',excluded:true}]}},{familyId:'f1'});
 applyAction(state,{type:'setMeal',mealId:'31-dinner',expectedVersion:1,fields:{aperitivos:'Pan'},items:{aperitivos:[{id:'dish-1',text:'Pan',excluded:false}]}},{familyId:'f1'});
 assert.deepEqual(state.preferences.f1['31-dinner'].items.maridajes,[{id:'drink-1',text:'Agua',excluded:true}]);
 applyAction(state,{type:'setMeal',mealId:'31-dinner',expectedVersion:2,fields:{aperitivos:'Queso'}},{familyId:'f1'});
 assert.equal(state.preferences.f1['31-dinner'].fields.maridajes,'Agua');assert.deepEqual(state.preferences.f1['31-dinner'].items.maridajes,[{id:'drink-1',text:'Agua',excluded:true}]);
 applyAction(state,{type:'setMeal',mealId:'31-dinner',expectedVersion:3,fields:{},items:{maridajes:[]}},{familyId:'f1'});
 upgradeState(state);assert.deepEqual(state.preferences.f1['31-dinner'].items.maridajes,[]);assert.equal(state.preferences.f1['31-dinner'].fields.maridajes,'');
});

