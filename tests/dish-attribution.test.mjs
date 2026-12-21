import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import * as model from '../worker/model.js';

const app=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function dishFoodIcon('),app.indexOf("document.addEventListener('change',async"));
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const item=(id,text,excluded=false)=>({id,text,excluded});
const save=(state,familyId,mealId,course,items)=>model.applyAction(state,{type:'setMeal',mealId,expectedVersion:state.preferences[familyId][mealId].version,fields:{},items:{[course]:items}},{familyId});
function view(state,day='31'){
  const meals=model.statisticsSnapshot(state,{familyId:'f4'}).meals.filter(meal=>meal.day===day);
  return runInNewContext(source+';dailyFoods(meals)',{...model,day,meals,esc,supportIcon:'♡',typeNames:{breakfast:'Desayuno',lunch:'Comida',dinner:'Cena'}});
}

test('Cada plato indica las familias que lo propusieron, sin duplicados ni familias que solo votaron',()=>{
  const state=model.newGroup(['Villa & <familia>','Batan','Rivas','Consuegra']);
  save(state,'f1','31-dinner','aperitivos',[item('a','Nachos'),item('b','NACHOS')]);
  save(state,'f2','31-dinner','aperitivos',[item('c','Náchos')]);
  save(state,'f3','31-dinner','aperitivos',[item('d','Nachos',true)]);
  save(state,'f3','1-lunch','aperitivos',[item('e','Nachos')]);
  model.applyAction(state,{type:'setMeal',mealId:'31-dinner',expectedVersion:1,fields:{},items:{aperitivos:[item('d','Nachos',true)],segundo:[item('f','Nachos')]}},{familyId:'f3'});
  model.applyAction(state,{type:'voteDish',mealId:'31-dinner',course:'aperitivos',targetFamilyId:'f1',itemId:'a',voted:true},{familyId:'f4'});
  let html=view(state);
  const aperitivos=html.match(/<article class="food-row" data-meal="31-dinner" data-course="aperitivos"[\s\S]*?<\/article>/)[0];
  assert.match(aperitivos,/<small class="dish-attribution">Villa &amp; &lt;familia&gt;, Batan<\/small>/);
  assert.doesNotMatch(aperitivos,/A proposición de/);
  assert.doesNotMatch(aperitivos,/Rivas|Consuegra/);
  assert.equal((aperitivos.match(/Villa/g)??[]).length,1);
  assert.ok(aperitivos.indexOf('dish-attribution')>aperitivos.indexOf('<span>Nachos</span>'));
  assert.ok(aperitivos.indexOf('dish-attribution')<aperitivos.indexOf('food-track'));
  save(state,'f2','31-dinner','aperitivos',[]);
  html=view(state);
  assert.doesNotMatch(html,/<small class="dish-attribution">[^<]*Batan/);
});

test('La atribución aparece en desayunos, aperitivos, primeros, segundos, postres y bebidas',()=>{
  const state=model.newGroup(['Villa','Batan','Rivas','Consuegra']);
  for(const meal of state.meals)for(const course of model.coursesForMeal(meal)){
    const text=`Plato de ${meal.id} ${course}`;
    save(state,'f2',meal.id,course,[item('dish',text)]);
    const html=view(state,meal.day);
    assert.ok(html.includes(`<span>${text}</span>`));
    assert.match(html,/<small class="dish-attribution">Batan<\/small>/);
  }
});
