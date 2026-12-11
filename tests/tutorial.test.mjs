import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tutorialKey,tutorialIsHidden,rememberTutorial,newTutorialPractice,editTutorialPractice} from '../public/tutorial.js';

const memory=()=>{const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};
test('Ocultar la guía se recuerda por familia y navegador; puede activarse otra vez',()=>{
  const storage=memory(),family={roomId:'grupo-prueba',familyId:'f1'},other={...family,familyId:'f2'};
  assert.equal(tutorialIsHidden(storage,family),false);
  assert.equal(rememberTutorial(storage,family,true),true);
  assert.equal(tutorialIsHidden(storage,family),true);
  assert.equal(tutorialIsHidden(storage,other),false);
  assert.equal(tutorialIsHidden(memory(),family),false);
  assert.equal(rememberTutorial(storage,family,false),true);
  assert.equal(tutorialIsHidden(storage,family),false);
  assert.equal(tutorialKey(null),null);
  assert.equal(rememberTutorial(storage,null,true),false);
});

test('La guía sigue disponible si el navegador bloquea el almacenamiento',()=>{
  const blocked={getItem(){throw Error('bloqueado');},setItem(){throw Error('bloqueado');},removeItem(){throw Error('bloqueado');}};
  const family={roomId:'grupo-prueba',familyId:'f1'};
  assert.equal(tutorialIsHidden(blocked,family),false);
  assert.equal(rememberTutorial(blocked,family,true),false);
});

test('La práctica permite añadir, descartar, recuperar, borrar, guardar y retirar un voto',()=>{
  const initial=newTutorialPractice(),original=structuredClone(initial);
  let practice=editTutorialPractice(initial,{type:'add',text:' Croquetas '});
  assert.equal(practice.items[1].text,'Croquetas');
  assert.deepEqual(initial,original,'La práctica no debe modificar un estado compartido.');
  const id=practice.items[1].id;
  practice=editTutorialPractice(practice,{type:'toggle',id});assert.equal(practice.items[1].excluded,true);
  practice=editTutorialPractice(practice,{type:'toggle',id});assert.equal(practice.items[1].excluded,false);
  practice=editTutorialPractice(practice,{type:'save'});assert.equal(practice.saved,true);
  practice=editTutorialPractice(practice,{type:'delete',id});assert.equal(practice.items.length,1);assert.equal(practice.saved,false);
  practice=editTutorialPractice(practice,{type:'vote'});assert.equal(practice.voted,true);
  practice=editTutorialPractice(practice,{type:'vote'});assert.equal(practice.voted,false);
  assert.equal(editTutorialPractice(practice,{type:'add',text:'   '}).items.length,1);
  assert.deepEqual(newTutorialPractice(),original,'Repetir la guía debe crear un ejemplo nuevo.');
});
