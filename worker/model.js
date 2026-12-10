export const DAYS = [
  {id:'31',label:'31 de diciembre',number:'31',month:'Diciembre',meals:[['breakfast',null],['lunch','Comida de recepción'],['dinner','Cena de fin de año']]},
  {id:'1',label:'1 de enero',number:'1',month:'Enero',meals:[['breakfast','Desayuno del 1 de enero'],['lunch','Comida de primero de año'],['dinner','Cena de primero de año']]},
  {id:'2',label:'2 de enero',number:'2',month:'Enero',meals:[['breakfast','Desayuno del 2 de enero'],['lunch','Comida del 2 de enero'],['dinner','Cena del 2 de enero']]},
  {id:'3',label:'3 de enero',number:'3',month:'Enero',meals:[['breakfast','Desayuno de despedida'],['lunch',null],['dinner',null]]},
];
export const COURSES={breakfast:'¿Qué queréis desayunar?',aperitivos:'Aperitivos',primero:'Primero',segundo:'Segundo',postre:'Postre'};
export class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const fail=(message,status)=>{throw new InputError(message,status);};
function text(v,max=2000){if(typeof v!=='string'||v.length>max)fail('Revisa el texto introducido.');return v.trim();}
function count(v){if(!Number.isInteger(v)||v<0||v>50)fail('Revisa el número de asistentes.');return v;}
export function newGroup(names=[]){
  if(!Array.isArray(names)||names.length>4)fail('Introduce los nombres de las cuatro familias.');
  const state={schema:2,title:'Fin de año en familia',families:Array.from({length:4},(_,i)=>({id:`f${i+1}`,name:text(names[i]??`Familia ${i+1}`,50)||`Familia ${i+1}`,adults:0,children:0,notes:'',version:0})),meals:DAYS.flatMap(d=>d.meals.filter(([,name])=>name).map(([type,name])=>({id:`${d.id}-${type}`,day:d.id,type,name}))),preferences:{}};
  return upgradeState(state);
}
export function upgradeState(state){
  state.preferences??={};
  for(const f of state.families){
    f.version??=0;state.preferences[f.id]??={};
    for(const meal of state.meals){
      if(state.preferences[f.id][meal.id])continue;
      const fields={};
      // Preserve text previously entered by each family. Legacy shared data stays in
      // storage for recovery, but is never included in a family response.
      for(const p of meal.proposals??[]){if(p.owner===f.id){fields[p.course]=[fields[p.course],p.title].filter(Boolean).join('\n');if(p.notes)fields.notes=[fields.notes,p.notes].filter(Boolean).join('\n');}}
      state.preferences[f.id][meal.id]={fields,version:0};
    }
  }
  state.schema=2;return state;
}
export function familySnapshot(state,actor){
  const own=state.families.find(f=>f.id===actor.familyId);if(!own)fail('Acceso de familia no válido.',403);
  return {schema:2,family:{...own},meals:state.meals.map(m=>({id:m.id,day:m.day,type:m.type,name:m.name,...state.preferences[own.id][m.id]})),...(actor.admin?{familyDirectory:state.families.map(({id,name})=>({id,name}))}:{})};
}
export function applyAction(state,a,actor){
  if(!a||typeof a!=='object')fail('No se pudo leer el menú.');
  if(a.familyId&&a.familyId!==actor.familyId||a.asFamily&&a.asFamily!==actor.familyId)fail('Solo puedes acceder al menú de tu familia.',403);
  const own=state.families.find(f=>f.id===actor.familyId);if(!own)fail('Familia no encontrada.',403);
  if(a.type==='family'){
    if(a.expectedVersion!==own.version)fail('Los datos de tu familia han cambiado en otro dispositivo. Revisa y vuelve a guardar.',409);
    const name=text(a.name,50);if(!name)fail('Escribe el nombre de tu familia.');
    Object.assign(own,{name,adults:count(a.adults),children:count(a.children),notes:text(a.notes??'',1000),version:own.version+1});return state;
  }
  if(a.type!=='setMeal')fail('Este menú ahora se rellena directamente. Actualiza la página.',400);
  const meal=state.meals.find(m=>m.id===a.mealId);if(!meal)fail('Ese turno no corresponde a la estancia.',404);
  const saved=state.preferences[own.id][meal.id];
  if(a.expectedVersion!==saved.version)fail('Este menú ha cambiado en otro dispositivo de tu familia. Tus textos siguen en pantalla; revísalos y vuelve a guardar.',409);
  if(!a.fields||typeof a.fields!=='object'||Array.isArray(a.fields))fail('Revisa los apartados del menú.');
  const allowed=meal.type==='breakfast'?['breakfast','notes']:['aperitivos','primero','segundo','postre','notes'];
  if(Object.keys(a.fields).some(k=>!allowed.includes(k)))fail('Hay un apartado que no corresponde a este turno.');
  state.preferences[own.id][meal.id]={fields:Object.fromEntries(allowed.map(k=>[k,text(a.fields[k]??'')])),version:saved.version+1};return state;
}
