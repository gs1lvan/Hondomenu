export const DAYS = [
  {id:'31',label:'31 de diciembre',number:'31',month:'Diciembre',meals:[['breakfast',null],['lunch',null],['dinner','Cena de fin de año']]},
  {id:'1',label:'1 de enero',number:'1',month:'Enero',meals:[['breakfast','Desayuno del 1 de enero'],['lunch','Comida de primero de año'],['dinner','Cena de primero de año']]},
  {id:'2',label:'2 de enero',number:'2',month:'Enero',meals:[['breakfast','Desayuno del 2 de enero'],['lunch','Comida del 2 de enero'],['dinner','Cena del 2 de enero']]},
  {id:'3',label:'3 de enero',number:'3',month:'Enero',meals:[['breakfast','Desayuno de despedida'],['lunch',null],['dinner',null]]},
];
// Keep saved menus for disabled slots, but exclude them from current activity.
export function isMealEnabled(meal){return DAYS.some(day=>day.meals.some(([type,name])=>name&&`${day.id}-${type}`===meal.id));}
export const COURSES={breakfast:'¿Qué queréis desayunar?',aperitivos:'Aperitivos',primero:'Primero',segundo:'Segundo',postre:'Postre',maridajes:'Maridajes'};
export const DEFAULT_MENUS={
  '31-lunch':{aperitivos:'Aceitunas y patatas fritas',primero:'Ensalada de tomate',segundo:'Tortilla de patatas y pan',postre:'Fruta de temporada',notes:''},
  '31-dinner':{aperitivos:'Jamón, queso y langostinos',primero:'Crema de verduras',segundo:'Pollo al horno con patatas',postre:'Turrones, dulces navideños y uvas',notes:''},
  '1-breakfast':{breakfast:'Café, leche o cacao\nTostadas con aceite, tomate o mermelada\nFruta',notes:''},
  '1-lunch':{aperitivos:'Aceitunas y queso',primero:'Ensalada mixta',segundo:'Arroz con pollo y verduras',postre:'Fruta de temporada',notes:''},
  '1-dinner':{aperitivos:'Hummus con zanahoria y pan',primero:'Sopa de fideos',segundo:'Sándwiches calientes de jamón y queso',postre:'Yogur',notes:''},
  '2-breakfast':{breakfast:'Café, leche o cacao\nPan tostado con aceite o mermelada\nYogur y fruta',notes:''},
  '2-lunch':{aperitivos:'Aceitunas y frutos secos',primero:'Ensalada de tomate y queso fresco',segundo:'Lentejas con verduras',postre:'Fruta de temporada',notes:''},
  '2-dinner':{aperitivos:'Queso y tostas',primero:'Crema de calabacín',segundo:'Pizzas caseras variadas',postre:'Yogur o fruta',notes:''},
  '3-breakfast':{breakfast:'Café, leche o cacao\nTostadas y bollería\nFruta',notes:''},
};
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
      let saved=state.preferences[f.id][meal.id];
      if(!saved){
        const fields={};
        // Recover each family's previous text and fill untouched courses with defaults.
        for(const p of meal.proposals??[]){if(p.owner===f.id){fields[p.course]=[fields[p.course],p.title].filter(Boolean).join('\n');if(p.notes)fields.notes=[fields.notes,p.notes].filter(Boolean).join('\n');}}
        saved=state.preferences[f.id][meal.id]={fields,version:0};
      }
      if(saved.defaultsVersion!==1){
        // Menus already saved by a family, including intentionally cleared fields,
        // remain exactly as that family left them.
        if(saved.version===0)saved.fields={...(DEFAULT_MENUS[meal.id]??{}),...saved.fields};
        saved.defaultsVersion=1;
      }
    }
  }
  for(const family of state.families)for(const meal of state.meals){
    const saved=state.preferences[family.id][meal.id];
    saved.items??={};
    for(const course of coursesForMeal(meal))saved.items[course]??=itemsFromText(saved.fields[course]??'',course);
  }
  state.dishVotes??={};
  state.schema=4;return state;
}
export function familySnapshot(state,actor){
  const own=state.families.find(f=>f.id===actor.familyId);if(!own)fail('Acceso de familia no válido.',403);
  return {schema:4,family:{...own},meals:state.meals.filter(isMealEnabled).map(m=>({id:m.id,day:m.day,type:m.type,name:m.name,...state.preferences[own.id][m.id]})),...(actor.admin?{familyDirectory:state.families.map(({id,name})=>({id,name}))}:{})};
}
export function coursesForMeal(meal){return meal.type==='breakfast'?['breakfast']:['aperitivos','primero','segundo','postre','maridajes'];}
export function itemsFromText(value,course){return String(value??'').split(/\r?\n/).map((value,index)=>({id:`legacy-${course}-${index}`,text:value.replace(/^\s*[-•]\s+/,'').trim(),excluded:false})).filter(item=>item.text);}
export function normalizedDish(value){return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();}
function dishVoteKey(mealId,course,value){return JSON.stringify([mealId,course,normalizedDish(value)]);}
// Unchanged starter rows are suggestions, even when another course was saved.
function isStarter(meal,course,item){
  if(item.id.startsWith('demo-'))return true;
  if(!item.id.startsWith('legacy-'))return false;
  return itemsFromText(DEFAULT_MENUS[meal.id]?.[course],course).some(row=>row.id===item.id&&normalizedDish(row.text)===normalizedDish(item.text));
}
export function statisticsSnapshot(state,actor){
  if(!state.families.some(f=>f.id===actor.familyId))fail('Acceso de familia no válido.',403);
  return {familyId:actor.familyId,meals:state.meals.filter(isMealEnabled).map(meal=>({id:meal.id,day:meal.day,type:meal.type,name:meal.name,families:state.families.map(family=>({id:family.id,name:family.name,items:Object.fromEntries(coursesForMeal(meal).map(course=>[course,state.preferences[family.id][meal.id].items[course].filter(item=>!isStarter(meal,course,item)&&item.text.trim()).map(item=>{
    const key=dishVoteKey(meal.id,course,item.text);
    const proposers=item.excluded?[]:state.families.filter(f=>state.preferences[f.id][meal.id].items[course].some(i=>!i.excluded&&!isStarter(meal,course,i)&&dishVoteKey(meal.id,course,i.text)===key));
    const ids=new Set([...(state.dishVotes[key]??[]),...proposers.map(f=>f.id)]);
    const voters=item.excluded?[]:state.families.filter(f=>ids.has(f.id));
    const foodKey='dish:'+normalizedDish(item.text);
    return {...item,food:resolvedFood(item.text,state.foodLabels?.[foodKey]),votes:voters.length,voted:!item.excluded&&ids.has(actor.familyId),proposed:proposers.some(f=>f.id===actor.familyId),supporters:voters.map(f=>f.name),matchingFamilies:proposers.length};
  })]))}))}))};
}
function positions(state,owner){
  const active=new Set(),mine=new Map();
  for(const family of state.families)for(const meal of state.meals)for(const course of coursesForMeal(meal)){
    for(const item of state.preferences[family.id][meal.id].items[course]){
      if(item.excluded||isStarter(meal,course,item))continue;
      const key=dishVoteKey(meal.id,course,item.text);
      active.add(key);
      if(family.id===owner&&!isStarter(meal,course,item))mine.set(key,normalizedDish(item.text));
    }
  }
  return {active,mine};
}
function reconcileVotes(state,owner,before){
  const {active,mine}=positions(state,owner);
  const added=new Map();
  for(const [key,name] of mine)if(!before.mine.has(key)){
    if(!added.has(name))added.set(name,[]);
    added.get(name).push(key);
  }
  // Votes disappear from the public tally immediately. Keep unmatched ballots
  // privately for the next save by this family (cut, save, then paste).
  state.pendingMoves??={};
  const pending=state.pendingMoves[owner]??[];
  const removed=[];
  for(const [key,voters] of Object.entries(state.dishVotes)){
    if(active.has(key))continue;
    if(before.mine.has(key))removed.push({key,name:before.mine.get(key),voters});
    delete state.dishVotes[key];
  }
  const waiting=[];
  for(const record of [...removed,...pending]){
    if(active.has(record.key))continue;
    const targets=added.get(record.name)??[];
    if(!targets.length){if(removed.includes(record))waiting.push(record);continue;}
    const [meal,course]=JSON.parse(record.key);
    const sameCourse=targets.filter(t=>JSON.parse(t)[1]===course);
    const candidates=sameCourse.length?sameCourse:targets;
    if(candidates.length!==1)continue;
    const destination=candidates[0];
    if(pending.includes(record)&&JSON.parse(destination)[0]===meal)continue;
    state.dishVotes[destination]=[...new Set([...(state.dishVotes[destination]??[]),...record.voters])];
  }
  state.pendingMoves[owner]=waiting;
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
  if(a.type==='classifyFood'){
    const name=normalizedDish(text(a.name));
    if(!name||!Number.isInteger(a.index)||a.index<0||a.index>=foods.length)fail('Revisa el alimento.');
    if(!state.meals.filter(isMealEnabled).some(m=>coursesForMeal(m).some(c=>state.preferences[own.id][m.id].items[c].some(i=>!i.excluded&&normalizedDish(i.text)===name&&!isStarter(m,c,i)))))fail('Solo puedes clasificar platos de tu menú.',403);
    state.foodLabels??={};
    const key='dish:'+name;
    if((resolvedFood(name,state.foodLabels[key]))!==a.previous)fail('La categoría ha cambiado. Vuelve a elegirla.',409);
    state.foodLabels[key]=a.index;
    return state;
  }
  if(a.type==='voteDish'){
    const meal=state.meals.find(m=>m.id===a.mealId&&isMealEnabled(m));
    if(!meal||!coursesForMeal(meal).includes(a.course))fail('Plato no encontrado.',404);
    const target=state.families.find(f=>f.id===a.targetFamilyId);
    const item=target&&state.preferences[target.id][meal.id].items[a.course].find(i=>i.id===a.itemId);
    if(!item||item.excluded||isStarter(meal,a.course,item)||(a.name!==undefined&&normalizedDish(a.name)!==normalizedDish(item.text)))fail('Este plato ya no está disponible para votar.',409);
    if(typeof a.voted!=='boolean')fail('Revisa el voto.');
    const key=dishVoteKey(meal.id,a.course,item.text),voters=new Set(state.dishVotes[key]??[]);
    if(a.voted)voters.add(actor.familyId);else voters.delete(actor.familyId);
    if(voters.size)state.dishVotes[key]=[...voters];else delete state.dishVotes[key];
    return state;
  }
  if(a.type!=='setMeal'&&a.type!=='setMeals')fail('Actualiza la página para guardar el menú.');
  const updates=a.type==='setMeal'?[a]:a.meals;
  if(!Array.isArray(updates)||!updates.length||updates.length>state.meals.length||
     new Set(updates.map(entry=>entry?.mealId)).size!==updates.length)fail('Revisa los turnos.');
  const before=positions(state,own.id);
  const next={...state,preferences:{...state.preferences,[own.id]:{...state.preferences[own.id]}}};
  for(const update of updates){
    if(!update||typeof update.mealId!=='string')fail('Turno incorrecto.');
    try{writeMeal(next,update,own);}
    catch(error){error.mealId=update.mealId;throw error;}
  }
  state.preferences=next.preferences;
  reconcileVotes(state,own.id,before);
  return state;
}
function writeMeal(state,a,own){
  const meal=state.meals.find(m=>m.id===a.mealId&&isMealEnabled(m));if(!meal)fail('Ese turno no corresponde a la estancia.',404);
  const saved=state.preferences[own.id][meal.id];
  if(a.expectedVersion!==saved.version)fail('Este menú ha cambiado en otro dispositivo de tu familia. Tus textos siguen en pantalla; revísalos y vuelve a guardar.',409);
  if(!a.fields||typeof a.fields!=='object'||Array.isArray(a.fields))fail('Revisa los apartados del menú.');
  const allowed=[...coursesForMeal(meal),'notes'];
  if(Object.keys(a.fields).some(k=>!allowed.includes(k)))fail('Hay un apartado que no corresponde a este turno.');
  const fields=Object.fromEntries(allowed.map(k=>[k,text(a.fields[k]??(k==='maridajes'?saved.fields[k]??'':''))])),items={};
  if(a.items!==undefined&&(!a.items||typeof a.items!=='object'||Array.isArray(a.items)||Object.keys(a.items).some(k=>!coursesForMeal(meal).includes(k))))fail('Revisa la lista de platos.');
  for(const course of coursesForMeal(meal)){
    if(a.items===undefined){items[course]=course==='maridajes'&&!Object.hasOwn(a.fields,course)?structuredClone(saved.items[course]??[]):itemsFromText(fields[course],course);continue;}
    const list=a.items[course]??(course==='maridajes'?saved.items[course]??[]:[]);
    if(!Array.isArray(list)||list.length>50)fail('Cada apartado admite hasta 50 platos.');
    const ids=new Set();
    items[course]=list.map(item=>{
      if(!item||typeof item.id!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(item.id)||ids.has(item.id)||typeof item.excluded!=='boolean')fail('Revisa la lista de platos.');
      ids.add(item.id);const value=text(item.text,2000);if(/[\r\n]/.test(value))fail('Escribe cada plato en una línea distinta.');
      const example=item.id.startsWith('demo-')&&saved.items[course]?.find(i=>i.id===item.id);
      const id=example&&normalizedDish(example.text)!==normalizedDish(value)?crypto.randomUUID():item.id;
      return {id,text:value,excluded:item.excluded};
    }).filter(item=>item.text);
    fields[course]=text(items[course].map(item=>item.text).join('\n'));
  }
  state.preferences[own.id][meal.id]={fields,items,version:saved.version+1,defaultsVersion:1};

}

// Statistics already contain the full vote count for every occurrence.
export function votingDishes(meal,course){
  const dishes=new Map();
  for(const family of meal.families){
    for(const item of family.items[course]??[]){
      const key=normalizedDish(item.text);
      if(!key||item.excluded||dishes.has(key))continue;
      dishes.set(key,{item,familyId:family.id});
    }
  }
  return [...dishes.values()].sort((a,b)=>b.item.votes-a.item.votes||a.item.text.localeCompare(b.item.text,'es',{sensitivity:'base'}));
}

// The icon order matches the food atlas. First matching ingredient wins.
export const foods=[
 ['Pollo','#d59b23','pollos?|gallinas?|alitas?|nuggets?|pechugas?'],
 ['Cerdo','#d98298','cerdo|cochinillo|panceta|bacon|beicon|torreznos?|costillas?|puerco|lechon|secreto iberico|presa iberica|lomo'],
 ['Ternera','#c86641','ternera|ternero|vaca|vacuno|buey|entrecot|chuleton|cachopos?'],
 ['Cordero','#a85e42','cordero|lechazo|cabrito'],
 ['Pavo','#bd7c36','pavo'],
 ['Conejo','#bc8282','conejo'],
 ['Pescado','#429bc4','pescados?|merluza|salmon|dorada|lubina|atun|bonito|bacalao|sardinas?|anchoas?|boquerones|rape|trucha|emperador|lenguado|rodaballo|sushi'],
 ['Marisco','#e8755a','mariscos?|langostinos?|gambas?|gambones?|mejillones?|almejas?|ostras?|calamares?|sepia|cangrejos?|zamburinas?|vieiras?|bogavante'],
 ['Pulpo','#9c76bd','pulpo'],
 ['Verduras','#699c39','verduras?|vegetales?|brocoli|zanahorias?|cogollos?|tomates?|pimientos?|alcachofas?|judias verdes|esparragos?|calabacin|berenjenas?|aceitunas?|aguacates?|guacamole|pisto|espinacas?|coliflor|lechuga|pepinos?|calabaza|cebolla'],
 ['Frutas','#dc6058','frutas?|manzanas?|naranjas?|uvas?|peras?|fresas?|platanos?|pina|sandia|melon|mandarinas?|kiwis?'],
 ['Setas','#a57854','setas?|hongos?|champinones?|boletus|niscalos?'],
 ['Legumbres','#b08047','legumbres?|humm?us|lentejas?|garbanzos?|judias|alubias?|fabada|cocido|guisantes?'],
 ['Arroz','#bb982f','arroz|arroces|paellas?|risott?os?'],
 ['Pasta','#d79b21','pasta|macarrones|espaguetis?|spaghetti|lasagna|lasana|canelones|tallarines|raviolis?|fideua|fideos'],
 ['Pan','#c38e49','pan|tostas?|tostadas?|bocadillos?|sandwich(es)?|bocatas?|migas|empanadas?|empanadillas?'],
 ['Huevos','#dbaa22','huevos?|tortillas?|revueltos?'],
 ['Patatas','#c29149','patatas?|papas?|bravas'],
 ['Frutos secos','#af7337','frutos secos|almendras?|nueces|cacahuetes|avellanas?|pistachos?'],
 ['Lácteos','#e3b51d','leche|quesos?|yogur(es)?|yogurt|lacteos|mantequilla|nata|cuajada'],
 ['Pizza','#d65d37','pizzas?'],
 ['Hamburguesa','#ae7237','hamburguesas?|burgers?'],
 ['Sopa','#ce7942','sopas?|sopitas?|cremas?|caldos?|calditos?|gazpacho|salmorejo|pures?|consomes?'],
 ['Ensalada','#449d65','ensaladas?|ensaladillas?'],
 ['Embutidos','#bf5553','embutidos?|chorizos?|salchichas?|jamon|fuet|salchichon|lomo embuchado|morcillas?|pate|salami'],
 ['Dulces','#cd769d','tartas?|pasteles?|dulces?|postres?|turrones|turron|bizcochos?|flan|churros|bolleria|galletas?|roscon|polvorones|croissants?|tortitas|brownies?'],
 ['Chocolate','#83513e','chocolate|cacao|bombones'],
 ['Helado','#a077c4','helados?|sorbetes?'],
 ['Agua','#549ed1','agua'],
 ['Refrescos','#db6548','refrescos?|coca ?cola|fanta|pepsi|limonada|tonica|sprite'],
 ['Café','#805c42','cafe|te|infusiones?|manzanilla'],
 ['Vino','#994366','vinos?|tinto|rioja|sangria|verdejo|ribera|albarino'],
 ['Cerveza','#d19a26','cervezas?|birras?|canas?'],
 ['Sin clasificar','#83908f',''],
 ['Nachos','#e9a323','nachos?|totopos?'],
 ['Escalivada','#d66332','escalivadas?|escalibadas?|verduras? asadas?|hortalizas? asadas?'],
 ['Macedonia','#dc617c','macedonias?|medonias?|ensalada de frutas?|frutas? (?:en |a )?(?:trocitos|trozos|dados|cubitos)|frutas? cortadas?'],
 ['Mango','#eca721','mangos?'],
 ['Snacks','#e95840','snacks?|snaks?|chips|patatas de bolsa|gusanitos|palomitas'],
 ['Granada','#bf2544','granadas?'],
 ['Perritos calientes','#c97032','perritos?(?: calientes?)?|hot ?dogs?'],
 ['Gofres','#d69c31','gofres?|waffles?'],
 ['Champán','#d5a233','champan|champagne|champana|champanes|cavas?'],
 ['Sidra','#619536','sidras?'],
 ['Zumos','#ee9514','zumos?|jugos?']
];
const unknownFood=foods.findIndex(([, ,words])=>!words);
const foodRules=foods.map(([, ,words])=>words&&new RegExp('\\b(?:'+words+')\\b'));
export function foodIndex(name){
 const value=normalizedDish(name).replace(/[^a-z0-9]+/g,' ').trim();
 if(/^humm?us\b/.test(value))return 12;
 if(/^tortilla (de )?(patatas?|espanola)\b/.test(value))return 17;
 // A cut describes the preparation. Let its explicit ingredient decide.
 const ingredient=value.replace(/\b(?:filetes?|filetitos?|pechugas?|alitas?|costillas?|costillares?|lomos?|solomillos?|chuletas?|escalopes?|carne(?: picada)?) (?:de |del )/g,' ');
 let best=Infinity,length=0,index=unknownFood;
 foodRules.forEach((rule,i)=>{if(!rule)return;const match=rule.exec(ingredient);
   if(match&&(match.index<best||(match.index===best&&match[0].length>length))){
     best=match.index;length=match[0].length;index=i;
   }});
 return index;
}
function resolvedFood(name,saved){
 if(saved==null)return foodIndex(name);
 if(foods[saved]?.[0]==='Café'){
   const detected=foodIndex(name);
   if(foods[detected][0]==='Macedonia')return detected;
 }
 return saved;
}
const drinkCategories=new Set(['Agua','Refrescos','Café','Cerveza','Vino','Champán','Sidra','Zumos']);
function foodGroups(meals,section){
 const groups=new Map();
 for(const meal of meals)for(const course of coursesForMeal(meal)){
   if((course==='aperitivos'?'aperitivos':meal.type)!==section)continue;
   for(const {item,familyId} of votingDishes(meal,course)){
     if(!item.votes)continue;
     const id=item.food??foodIndex(item.text);
     const drink=(section==='lunch'||section==='dinner')&&(course==='maridajes'||drinkCategories.has(foods[id][0]));
     const dessert=course==='postre'&&!drink;
     const key=drink?'drink-'+id:dessert?'dessert-'+id:id;
     if(!groups.has(key))groups.set(key,{id,drink,dessert,entries:[]});
     groups.get(key).entries.push({item,familyId,mealId:meal.id,type:meal.type,course});
   }
 }
 return [...groups.values()].sort((a,b)=>Number(a.drink)-Number(b.drink)||Number(a.dessert)-Number(b.dessert)||b.entries.length-a.entries.length||foods[a.id][0].localeCompare(foods[b.id][0],'es'));
}

export function foodSections(meals){
 return ['breakfast','aperitivos','lunch','dinner']
   .map(key=>({key,groups:foodGroups(meals,key)}))
   .filter(section=>section.groups.length);
}

