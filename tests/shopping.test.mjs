import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ingredientsForDish,shoppingDays,courseWinners,shoppingChoice} from '../public/shopping.js';
import {DAYS,newGroup,applyAction,statisticsSnapshot} from '../worker/model.js';
const actor=familyId=>({familyId,admin:false});
function propose(state,familyId,mealId,course,texts){
  applyAction(state,{type:'setMeal',mealId,expectedVersion:state.preferences[familyId][mealId].version,fields:{},items:{[course]:texts.map((text,i)=>({id:`item-${i}`,text,excluded:false}))}},actor(familyId));
}
function vote(state,familyId,mealId,targetFamilyId,course,itemId='item-0'){
  applyAction(state,{type:'voteDish',mealId,targetFamilyId,course,itemId,voted:true},actor(familyId));
}
test('Los productos se agrupan por día a partir de los ganadores de todas las familias',()=>{
  const state=newGroup();
  propose(state,'f1','1-lunch','primero',['Ensalada de tomate']);
  propose(state,'f2','1-dinner','primero',['Ensalada de tomate y queso fresco']);
  propose(state,'f3','1-breakfast','breakfast',['Café y tostadas']);
  vote(state,'f4','1-lunch','f1','primero');vote(state,'f4','1-dinner','f2','primero');vote(state,'f1','1-breakfast','f3','breakfast');
  const days=shoppingDays(statisticsSnapshot(state,actor('f1')).meals,DAYS);
  assert.deepEqual(days.map(d=>d.id),['31','1','2','3']);
  const tomatoes=days[1].products.filter(p=>p.name==='Tomates');assert.equal(tomatoes.length,1);assert.equal(tomatoes[0].dishes.length,2);
  assert.ok(days[1].products.some(p=>p.name==='Café'));assert.ok(days[1].products.some(p=>p.name==='Pan'));
  assert.equal(days[2].products.length,0);assert.equal(days[3].hasVotes,false);
});
test('Los empates no duplican la compra: se añade la opción elegida y las elecciones antiguas se ignoran',()=>{
  const state=newGroup();propose(state,'f1','31-dinner','segundo',['Tortilla de patatas','Pollo al horno']);
  vote(state,'f3','31-dinner','f1','segundo');vote(state,'f2','31-dinner','f1','segundo','item-1');
  const meals=statisticsSnapshot(state,actor('f1')).meals;
  let day=shoppingDays(meals,DAYS)[0];assert.equal(day.ties.length,1);assert.equal(day.products.length,0);
  day=shoppingDays(meals,DAYS,{'31-dinner:segundo':shoppingChoice('Tortilla de patatas')})[0];
  assert.ok(day.products.some(p=>p.name==='Huevos'));assert.ok(!day.products.some(p=>p.name==='Pollo'));assert.equal(day.ties[0].selected,true);
  day=shoppingDays(meals,DAYS,{'31-dinner:segundo':'opcion que ya no existe'})[0];assert.equal(day.products.length,0);
});
test('Las copias de un plato entre familias se normalizan y no se suman los votos compartidos',()=>{
  const meal={families:[{items:{aperitivos:[{text:'  QUÉSO  ',votes:2,excluded:false},{text:'Pan',votes:0,excluded:false}]}},{items:{aperitivos:[{text:'Queso',votes:2,excluded:false},{text:'Tomate',votes:9,excluded:true}]}}]};
  const winners=courseWinners(meal,'aperitivos');assert.equal(winners.length,1);assert.equal(winners[0].votes,2);
});
test('Las recetas desconocidas quedan por concretar; se respetan exclusiones expresas y productos especiales',()=>{
  const state=newGroup();propose(state,'f2','2-dinner','segundo',['Receta secreta de la abuela']);vote(state,'f1','2-dinner','f2','segundo');
  const day=shoppingDays(statisticsSnapshot(state,actor('f1')).meals,DAYS)[2];assert.equal(day.products.length,0);assert.equal(day.review[0].text,'Receta secreta de la abuela');
  assert.ok(!ingredientsForDish('Tortilla de patatas sin huevo').products.includes('Huevos'));
  assert.deepEqual(ingredientsForDish('Leche sin lactosa').products,['Leche sin lactosa']);
  assert.deepEqual(ingredientsForDish('Pan sin gluten').products,['Pan sin gluten']);
  assert.equal(ingredientsForDish('Sopa de fideos con ingrediente secreto').needsReview,true);
});
test('La propuesta mantiene la compra al retirar el voto externo hasta que se borra',()=>{
  const state=newGroup();propose(state,'f2','31-dinner','segundo',['Tortilla de patatas']);vote(state,'f1','31-dinner','f2','segundo');
  assert.ok(shoppingDays(statisticsSnapshot(state,actor('f1')).meals,DAYS)[0].products.length>0);
  applyAction(state,{type:'voteDish',mealId:'31-dinner',targetFamilyId:'f2',course:'segundo',itemId:'item-0',voted:false},actor('f1'));
  assert.ok(shoppingDays(statisticsSnapshot(state,actor('f1')).meals,DAYS)[0].products.length>0);propose(state,'f2','31-dinner','segundo',[]);
  assert.equal(shoppingDays(statisticsSnapshot(state,actor('f1')).meals,DAYS)[0].products.length,0);
});

