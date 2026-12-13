import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareTestData} from '../worker/api.js';
import {newGroup,applyAction} from '../worker/model.js';
test('Los ejemplos se añaden sin sustituir platos, notas, perfiles ni votos anteriores',()=>{
 const state=newGroup();
 applyAction(state,{type:'setMeal',mealId:'31-lunch',expectedVersion:0,fields:{aperitivos:'Mi plato',notes:'Mi nota'},items:{aperitivos:[{id:'my-item',text:'Mi plato',excluded:true}]}},{familyId:'f1'});
 const original=structuredClone(state.preferences.f1['31-lunch']);
 const env={FAMILY_TEST_DATA:JSON.stringify({id:'demo-test',families:{f1:{'31-lunch':{aperitivos:['Queso','Pan']}},f2:{'31-lunch':{segundo:['Pollo al horno']}}}})};
 prepareTestData(state,env);
 assert.deepEqual(state.preferences.f1['31-lunch'].items.aperitivos[0],original.items.aperitivos[0]);
 assert.equal(state.preferences.f1['31-lunch'].fields.notes,'Mi nota');
 assert.equal(state.preferences.f1['31-lunch'].items.aperitivos.length,3);
 assert.equal(state.preferences.f2['31-lunch'].items.segundo.at(-1).text,'Pollo al horno');
 assert.equal(state.families[0].name,'Familia 1');
});
test('La carga se aplica una sola vez, incluso si se vuelve a iniciar sesión',()=>{
 const state=newGroup(),env={FAMILY_TEST_DATA:JSON.stringify({id:'demo-once',families:{f1:{'1-breakfast':{breakfast:['Café']}}}})};
 prepareTestData(state,env);const saved=JSON.stringify(state);prepareTestData(state,env);assert.equal(JSON.stringify(state),saved);
 assert.equal(state.preferences.f1['1-breakfast'].version,1);
});
test('Sin configuración no se modifican los datos; se rechazan familias, turnos y campos inválidos',()=>{
 const state=newGroup(),saved=JSON.stringify(state);prepareTestData(state,{});assert.equal(JSON.stringify(state),saved);
 for(const families of [{f9:{}},{f1:{'3-lunch':{aperitivos:['Pan']}}},{f1:{'31-lunch':{unknown:['Pan']}}}])assert.throws(()=>prepareTestData(newGroup(),{FAMILY_TEST_DATA:JSON.stringify({id:'demo-bad',families})}));
});

test('Retirar ejemplos conserva platos nuevos y modificados, y los campos vacíos no se rellenan al recargar',()=>{
 const state=newGroup();
 const saved=state.preferences.f1['31-lunch'];
 saved.items.aperitivos.push({id:'demo-original-aperitivos-0',text:'Queso',excluded:true},{id:'own-new',text:'Mi plato',excluded:false});
 saved.items.primero[0].text='Primero elegido por la familia';
 const env={FAMILY_TEST_DATA:JSON.stringify({id:'demo-remove',mode:'remove',families:{f1:{'31-lunch':{aperitivos:[{...saved.items.aperitivos[0]},{id:'demo-original-aperitivos-0',text:'Queso'}],primero:[{id:saved.items.primero[0].id,text:'Ensalada de tomate'}],segundo:[{...saved.items.segundo[0]}],postre:[{...saved.items.postre[0]}]}}}})};
 prepareTestData(state,env);
 assert.deepEqual(state.preferences.f1['31-lunch'].items.aperitivos,[{id:'own-new',text:'Mi plato',excluded:false}]);
 assert.equal(state.preferences.f1['31-lunch'].items.primero[0].text,'Primero elegido por la familia');
 assert.equal(state.preferences.f1['31-lunch'].fields.segundo,'');
 assert.deepEqual(state.preferences.f1['31-lunch'].items.segundo,[]);
 const once=JSON.stringify(state);prepareTestData(state,env);assert.equal(JSON.stringify(state),once);
});
test('Retirar todas las copias de un ejemplo elimina sus votos sin tocar las notas',()=>{
 const state=newGroup();
 // Simulate a ballot recorded against a default before the voting list was filtered.
 state.dishVotes[JSON.stringify(['31-lunch','aperitivos',state.preferences.f1['31-lunch'].items.aperitivos[0].text.toLowerCase()])]=['f1'];
 assert.equal(Object.keys(state.dishVotes).length,1);
 const families=Object.fromEntries(state.families.map(f=>[f.id,{'31-lunch':{aperitivos:[{...state.preferences[f.id]['31-lunch'].items.aperitivos[0]}]}}]));
 state.preferences.f1['31-lunch'].fields.notes='Conservar esta nota';
 prepareTestData(state,{FAMILY_TEST_DATA:JSON.stringify({id:'demo-remove-votes',mode:'remove',families})});
 assert.deepEqual(state.dishVotes,{});
 assert.equal(state.preferences.f1['31-lunch'].fields.notes,'Conservar esta nota');
});
