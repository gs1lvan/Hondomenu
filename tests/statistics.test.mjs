import {test} from 'node:test';
import assert from 'node:assert/strict';
import {api} from '../worker/api.js';
import {newGroup,upgradeState,applyAction,statisticsSnapshot} from '../worker/model.js';
import {database} from '../scripts/sqlite-adapter.mjs';
const actor=id=>({familyId:id,admin:false});
const item=(id,text,excluded=false)=>({id,text,excluded});
const edit=(state,familyId,items,extra={})=>applyAction(state,{type:'setMeal',mealId:'31-lunch',expectedVersion:state.preferences[familyId]['31-lunch'].version,fields:{notes:'Nota privada del menú'},items:{aperitivos:items},...extra},actor(familyId));
const vote=(state,familyId,targetFamilyId,itemId,voted=true)=>applyAction(state,{type:'voteDish',mealId:'31-lunch',course:'aperitivos',targetFamilyId,itemId,voted},actor(familyId));
const shared=(state,familyId='f1')=>statisticsSnapshot(state,actor(familyId)).meals[0];
test('Los textos anteriores se convierten en listas sin borrar menús ni rellenar campos vaciados',()=>{
 const state=newGroup();state.preferences.f1['31-lunch']={fields:{aperitivos:'- Queso\n• Pan',primero:'',segundo:'',postre:'',notes:'Privado'},version:7,defaultsVersion:1};
 upgradeState(state);const saved=state.preferences.f1['31-lunch'];
 assert.equal(saved.version,7);assert.equal(saved.fields.aperitivos,'- Queso\n• Pan');assert.deepEqual(saved.items.aperitivos.map(i=>i.text),['Queso','Pan']);assert.deepEqual(saved.items.primero,[]);
 const once=JSON.stringify(state);upgradeState(state);assert.equal(JSON.stringify(state),once);
});
test('Las listas guardan platos tachados y borrados; los campos antiguos permanecen compatibles',()=>{
 const state=newGroup();edit(state,'f1',[item('a','Queso'),item('b','Pan',true)]);
 assert.equal(state.preferences.f1['31-lunch'].fields.aperitivos,'Queso\nPan');assert.equal(state.preferences.f1['31-lunch'].items.aperitivos[1].excluded,true);
 edit(state,'f1',[item('b','Pan',false)]);assert.equal(state.preferences.f1['31-lunch'].fields.aperitivos,'Pan');assert.equal(state.preferences.f1['31-lunch'].items.aperitivos[0].excluded,false);
 assert.throws(()=>edit(state,'f1',[item('b','Pan')],{expectedVersion:0}),e=>e.status===409);
});
test('Cada familia cuenta una vez por plato aunque aparezca en varios menús; se puede votar varios y retirar el voto',()=>{
 const state=newGroup();edit(state,'f1',[item('a','Queso'),item('b','Pan')]);edit(state,'f2',[item('c','  QUÉSO  ')]);
 vote(state,'f3','f1','a');vote(state,'f3','f2','c');vote(state,'f3','f1','b');vote(state,'f4','f1','a');
 const first=shared(state,'f3').families[0].items.aperitivos;
 assert.equal(first[0].votes,4);assert.equal(first[0].voted,true);assert.equal(first[0].matchingFamilies,2);assert.equal(first[1].votes,2);
 assert.equal(shared(state).families[1].items.aperitivos[0].votes,4);
 vote(state,'f3','f2','c',false);assert.equal(shared(state,'f3').families[0].items.aperitivos[0].votes,3);assert.equal(shared(state,'f3').families[0].items.aperitivos[0].voted,false);
});
test('Tachar, borrar o renombrar no traslada votos a otro plato y conserva los apoyos de opciones que siguen activas',()=>{
 const state=newGroup();edit(state,'f1',[item('a','Queso')]);edit(state,'f2',[item('b','Queso')]);vote(state,'f3','f1','a');
 edit(state,'f1',[item('a','Queso',true)]);assert.equal(shared(state).families[0].items.aperitivos[0].votes,0);assert.equal(shared(state).families[1].items.aperitivos[0].votes,2);assert.throws(()=>vote(state,'f4','f1','a'),e=>e.status===409);
 edit(state,'f2',[]);assert.equal(Object.keys(state.dishVotes).length,0);
 edit(state,'f1',[item('a','Queso')]);assert.equal(shared(state).families[0].items.aperitivos[0].votes,1);
 vote(state,'f3','f1','a');edit(state,'f1',[item('a','Tomate')]);assert.equal(shared(state).families[0].items.aperitivos[0].votes,1);
});
test('Estadística comparte platos pero no notas del menú ni datos del perfil',()=>{
 const state=newGroup();edit(state,'f2',[item('a','Plato compartido')]);state.families[1].notes='Alergia privada';state.families[1].adults=23;
 const snapshot=JSON.stringify(statisticsSnapshot(state,actor('f1')));
 assert.ok(snapshot.includes('Plato compartido'));assert.ok(!snapshot.includes('Nota privada'));assert.ok(!snapshot.includes('Alergia privada'));assert.ok(!snapshot.includes('adults'));assert.ok(!snapshot.includes('children'));
 assert.throws(()=>statisticsSnapshot(state,actor('f9')),e=>e.status===403);
});
test('Se rechazan listas inválidas, platos no existentes y votos emitidos como otra familia',()=>{
 const state=newGroup();
 for(const items of [[item('a','Queso'),item('a','Pan')],[item('../a','Queso')],[item('a','Pan\nQueso')],Array.from({length:51},(_,i)=>item(`i-${i}`,'Pan'))])assert.throws(()=>edit(state,'f1',items),e=>e.status===400);
 assert.throws(()=>vote(state,'f1','f2','no-existe'),e=>e.status===409);
 assert.throws(()=>applyAction(state,{type:'voteDish',familyId:'f2'},actor('f1')),e=>e.status===403);
});
async function call(DB,path,body,token){return api(new Request(`https://menu.test${path}`,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});}
test('Estadística exige sesión, conserva votos simultáneos de dos familias y los devuelve al recargar',async()=>{
 const DB=database();try{
 const a=await(await call(DB,'/api/groups',{})).json(),path=`/api/groups/${a.roomId}`;
 const b=await(await call(DB,`${path}/access`,{familyId:'f2'},a.token)).json();
 assert.equal((await call(DB,`${path}/statistics`)).status,401);
 const saved=await call(DB,`${path}/actions`,{action:{type:'setMeal',mealId:'31-lunch',expectedVersion:0,fields:{aperitivos:'Cogollos'}}},a.token);
 assert.equal(saved.status,200);
 const stats=await(await call(DB,`${path}/statistics`,null,b.token)).json();const dish=stats.statistics.meals[0].families[0].items.aperitivos[0];
 const action={type:'voteDish',mealId:'31-lunch',course:'aperitivos',targetFamilyId:'f1',itemId:dish.id,voted:true};
 const responses=await Promise.all([call(DB,`${path}/actions`,{action},a.token),call(DB,`${path}/actions`,{action},b.token)]);assert.deepEqual(responses.map(r=>r.status),[200,200]);
 for(const token of [a.token,b.token]){const data=await(await call(DB,`${path}/statistics`,null,token)).json();assert.equal(data.statistics.meals[0].families[0].items.aperitivos[0].votes,2);assert.equal(data.statistics.meals[0].families[0].items.aperitivos[0].voted,true);}
 await call(DB,`${path}/actions`,{action:{...action,voted:false}},b.token);
 const reloaded=await(await call(DB,`${path}/statistics`,null,b.token)).json();assert.equal(reloaded.statistics.meals[0].families[0].items.aperitivos[0].votes,1);assert.equal(reloaded.statistics.meals[0].families[0].items.aperitivos[0].voted,false);
 const another=await(await call(DB,'/api/groups',{})).json();assert.equal((await call(DB,`/api/groups/${another.roomId}/statistics`,null,b.token)).status,401);
 }finally{DB.close();}
});
test('Las propuestas guardadas y votos anteriores de la misma familia cuentan una vez',()=>{
 const state=newGroup();
 edit(state,'f1',[item('a','Pan'),item('b',' PAN ')]);
 const dish=()=>shared(state,'f1').families[0].items.aperitivos[0];
 assert.equal(dish().votes,1);assert.equal(dish().proposed,true);
 vote(state,'f1','f1','a');edit(state,'f2',[item('c','Pan')]);
 assert.equal(dish().votes,2);assert.equal(dish().supporters.length,2);
 vote(state,'f1','f1','a',false);assert.equal(dish().votes,2);
});
test('Guardar otro apartado no da votos a las sugerencias iniciales',()=>{
 const state=newGroup(),items=structuredClone(state.preferences.f1['31-lunch'].items);
 items.primero[0].text='Crema de puerros';
 applyAction(state,{type:'setMeal',mealId:'31-lunch',expectedVersion:0,fields:{},items},actor('f1'));
 const menu=shared(state,'f1').families[0].items;
 assert.deepEqual(menu.aperitivos,[]);assert.equal(menu.primero[0].votes,1);
});

test('Una fila por plato activo y apartado, con el total compartido y un destino válido para votar',async()=>{
 const {votingDishes}=await import('../worker/model.js');
 const state=newGroup();
 edit(state,'f1',[item('a','Queso',true),item('b','Pan'),item('z','Sopa',true)]);
 edit(state,'f2',[item('c','Queso'),item('d','  PÁN  '),item('e','Aguacate')]);
 edit(state,'f3',[]);edit(state,'f4',[]);
 const rows=()=>votingDishes(shared(state,'f3'),'aperitivos');
 assert.deepEqual(rows().map(r=>r.item.text),['Pan','Aguacate','Queso']);
 assert.equal(rows()[0].item.votes,2);
 const {familyId,item:dish}=rows()[2];
 vote(state,'f3',familyId,dish.id);assert.deepEqual(rows().map(r=>r.item.text),['Pan','Queso','Aguacate']);
 vote(state,'f3',familyId,dish.id,false);assert.deepEqual(rows().map(r=>r.item.text),['Pan','Aguacate','Queso']);
});

test('Los 45 personajes clasifican por un único ingrediente principal',async()=>{
 const {foodIndex,foods}=await import('../worker/model.js');
 assert.equal(foods.length,45);
 for(const [name,label] of Object.entries({'Costilla de cerdo':'Cerdo','Hamburguesa de ternera con queso':'Hamburguesa','Paella mixta':'Arroz','Arroz con pollo':'Arroz','Canelones o Lasagna':'Pasta','Lasaña':'Pasta','Chiquillos':'Sin clasificar','Cogollos "Gonzalo"':'Verduras','Pollo con verduras':'Pollo','Pizzas':'Pizza','Torreznos':'Cerdo','Hummus + Zanahorias':'Legumbres'})){
   assert.equal(foods[foodIndex(name)][0],label,name);
 }
});
test('La gráfica cuenta platos activos, sin duplicar votos, y recuerda correcciones compartidas',async()=>{
 const {foodSections,foods}=await import('../worker/model.js');
 const state=newGroup();
 edit(state,'f1',[item('a','Paella'),item('b','Arroz negro'),item('c','Especial de casa'),item('d','Pavo',true)]);
 edit(state,'f2',[item('e','PAELLA')]);
 const rows=()=>foodSections([shared(state,'f2')])[0].groups.map(g=>[foods[g.id][0],g.entries.length]);
 assert.deepEqual(rows(),[['Arroz',2],['Sin clasificar',1]]);
 const action={type:'classifyFood',name:'Especial de casa',index:13,previous:33};
 assert.throws(()=>applyAction(state,action,actor('f2')),e=>e.status===403);
 applyAction(state,action,actor('f1'));
 assert.deepEqual(rows(),[['Arroz',3]]);
 assert.throws(()=>applyAction(state,action,actor('f1')),e=>e.status===409);
 assert.equal(shared(state).families[0].items.aperitivos[0].votes,2);
});

test('Los aperitivos conservan su turno sin repetirse en comida y cena',async()=>{
 const {foodSections}=await import('../worker/model.js');
 const state=newGroup();
 const day=()=>foodSections(statisticsSnapshot(state,actor('f1')).meals.filter(m=>m.day==='1'));
 assert.deepEqual(day(),[]);
 for(const type of ['breakfast','lunch','dinner']){
   const items=type==='breakfast'?{breakfast:[item('a','Café')]}:{aperitivos:[item('a','Queso')],segundo:[item('b','Arroz')]};
   applyAction(state,{type:'setMeal',mealId:'1-'+type,expectedVersion:0,fields:{},items},actor('f1'));
 }
 const sections=day();
 assert.deepEqual(sections.map(s=>s.key),['breakfast','aperitivos','lunch','dinner']);
 assert.deepEqual(sections.map(s=>s.groups.flatMap(g=>g.entries).length),[1,2,1,1]);
 assert.deepEqual(sections[1].groups[0].entries.map(e=>e.type),['lunch','dinner']);
});

test('El corte no determina el animal y la gráfica reúne filetes y alitas de pollo',async()=>{
 const {foodIndex,foods,foodSections}=await import('../worker/model.js');
 for(const [name,label] of Object.entries({
   'Filetes de pollo':'Pollo','Filete de ternera':'Ternera','Filetes de merluza':'Pescado',
   'Pechuga de pavo':'Pavo','Costillas de cordero':'Cordero','Costilla de cerdo':'Cerdo',
   'Filetes':'Sin clasificar','Hamburguesa de pollo':'Hamburguesa','Arroz con filetes de pollo':'Arroz'
 }))assert.equal(foods[foodIndex(name)][0],label,name);
 const state=newGroup();
 edit(state,'f1',[],{items:{segundo:[item('a','Filetes de pollo'),item('b','Alitas de pollo 🍗')]}});
 const [{groups}]=foodSections([shared(state)]);
 assert.deepEqual(groups.map(g=>[foods[g.id][0],g.entries.length]),[['Pollo',2]]);
});
test('Nachos tiene icono propio sin cambiar las categorías guardadas',async()=>{
 const {foods,foodIndex}=await import('../worker/model.js');
 for(const name of ['Nachos Guacamole "Grinch"','NACHOS con queso','Totopos'])assert.equal(foods[foodIndex(name)][0],'Nachos');
 assert.equal(foodIndex('Pan'),15);
 assert.equal(foodIndex('Especial de casa'),33);
});

const changeMeal=(mealId,name,expectedVersion=0)=>({mealId,expectedVersion,fields:{},items:{segundo:name?[item('plate',name)]:[]}});
const saveMenus=(s,...meals)=>applyAction(s,{type:'setMeals',meals},actor('f1'));
const cast=(s,family,mealId,target='f1')=>applyAction(s,{type:'voteDish',mealId,targetFamilyId:target,course:'segundo',itemId:'plate',voted:true},actor(family));
const menuAt=(s,id)=>statisticsSnapshot(s,actor('f3')).meals.find(m=>m.id===id);
const moved=()=>{const s=newGroup();saveMenus(s,changeMeal('31-lunch','Pollo al horno'));cast(s,'f3','31-lunch');return s;};
test('Cambiar día y turno en cualquier orden actualiza votos, gráfica y compra',async()=>{
 const {foodSections,DAYS}=await import('../worker/model.js');
 const {shoppingDays}=await import('../public/shopping.js');
 for(const reverse of [false,true]){
   const s=moved(),changes=[changeMeal('31-lunch',null,1),changeMeal('2-dinner',' POLLO  al horno ')];
   saveMenus(s,...(reverse?changes.reverse():changes));
   const src=menuAt(s,'31-lunch'),dst=menuAt(s,'2-dinner');
   assert.deepEqual(foodSections([src]),[]);
   assert.equal(foodSections([dst])[0].key,'dinner');
   const dish=dst.families[0].items.segundo[0];
   assert.equal(dish.votes,2);assert.equal(dish.voted,true);
   const days=shoppingDays(statisticsSnapshot(s,actor('f1')).meals,DAYS);
   assert.equal(days[0].hasVotes,false);assert.equal(days[2].hasVotes,true);
   assert.equal(Object.keys(s.dishVotes).length,1);
 }
});
test('Eliminar y volver a añadir en el siguiente guardado recupera los apoyos en la nueva fecha',()=>{
 const s=moved();saveMenus(s,changeMeal('31-lunch',null,1));
 assert.equal(Object.keys(s.dishVotes).length,0);
 saveMenus(s,changeMeal('1-lunch','Pollo al horno'));
 assert.equal(menuAt(s,'1-lunch').families[0].items.segundo[0].votes,2);
});
test('El destino combina apoyos sin contar dos veces a la misma familia',()=>{
 const s=moved();
 applyAction(s,{type:'setMeal',...changeMeal('1-dinner','Pollo al horno')},actor('f2'));
 cast(s,'f3','1-dinner','f2');cast(s,'f4','1-dinner','f2');
 saveMenus(s,changeMeal('31-lunch',null,1),changeMeal('1-dinner','Pollo al horno'));
 assert.equal(menuAt(s,'1-dinner').families[0].items.segundo[0].votes,4);
 assert.equal(Object.values(s.dishVotes)[0].length,2);
});
test('Si queda otra propuesta en origen conserva sus votos y no los clona',()=>{
 const s=moved();
 applyAction(s,{type:'setMeal',...changeMeal('31-lunch','Pollo al horno')},actor('f2'));
 saveMenus(s,changeMeal('31-lunch',null,1),changeMeal('1-dinner','Pollo al horno'));
 assert.equal(menuAt(s,'31-lunch').families[1].items.segundo[0].votes,2);
 assert.equal(menuAt(s,'1-dinner').families[0].items.segundo[0].votes,1);
});
test('Un conflicto de versión cancela todo el traslado',()=>{
 const s=moved(),before=structuredClone(s);
 assert.throws(()=>saveMenus(s,changeMeal('31-lunch',null,1),changeMeal('2-dinner','Pollo al horno',3)),e=>e.status===409&&e.mealId==='2-dinner');
 assert.deepEqual(s,before);
});

test('La comida del 31 se recalcula sin ejemplos, platos tachados ni votos sueltos',async()=>{
 const {votingDishes}=await import('../worker/model.js');
 const s=newGroup(),rows=()=>votingDishes(shared(s),'aperitivos');
 edit(s,'f1',[]);edit(s,'f2',[item('demo-test-aperitivos-0','Pan'),item('b','Queso',true)]);
 assert.deepEqual(rows(),[]);
 edit(s,'f3',[item('c','Cogollos')]);vote(s,'f1','f3','c');
 assert.equal(rows()[0].item.votes,2);
 edit(s,'f3',[]);assert.deepEqual(rows(),[]);
 edit(s,'f3',[item('c','Hummus')]);
 assert.throws(()=>applyAction(s,{type:'voteDish',name:'Cogollos',mealId:'31-lunch',course:'aperitivos',targetFamilyId:'f3',itemId:'c',voted:true},actor('f1')),e=>e.status===409);
});
test('Escalivada y macedonia conservan su propio icono frente a categorías generales',async()=>{
 const {foodIndex,foods}=await import('../worker/model.js');
 for(const [name,label] of Object.entries({'Escalivada':'Escalivada','Verduras asadas':'Escalivada','Macedonia de frutas':'Macedonia','Frutas en trocitos':'Macedonia','Ensalada de frutas':'Macedonia','Frutas':'Frutas','Verduras':'Verduras','Pollo con verduras asadas':'Pollo'}))assert.equal(foods[foodIndex(name)][0],label,name);
});
test('Los cinco nuevos iconos distinguen frutas, bebidas, snacks y meriendas',async()=>{
 const {foodIndex,foods}=await import('../worker/model.js');
 for(const [name,label] of Object.entries({'Mango de frutas':'Mango','Zumo de mango':'Zumos','Granadas de fruta':'Granada','Snacks':'Snacks','Patatas de bolsa':'Snacks','Perritos calientes':'Perritos calientes','Hot dog':'Perritos calientes','Gofres con chocolate':'Gofres','Waffle':'Gofres'}))assert.equal(foods[foodIndex(name)][0],label,name);
});

test('Comida y cena dejan las bebidas al final aunque tengan más platos',async()=>{
 const {foodSections,foods}=await import('../worker/model.js');
 const s=newGroup();
 for(const type of ['lunch','dinner']){
   const items={primero:[item('a','Pasta')],postre:[item('b','Café')],maridajes:[item('c','Agua'),item('d','Agua con gas'),item('e','Vino'),item('f','Cerveza'),item('g','Refrescos'),item('h','Kombucha')]};
   applyAction(s,{type:'setMeal',mealId:'31-'+type,expectedVersion:0,fields:{},items},actor('f1'));
 }
 const sections=foodSections(statisticsSnapshot(s,actor('f1')).meals);
 assert.deepEqual(sections.map(s=>s.key),['lunch','dinner']);
 for(const {groups} of sections){
   assert.deepEqual(groups.map(g=>foods[g.id][0]),['Pasta','Agua','Café','Cerveza','Refrescos','Sin clasificar','Vino']);
   assert.equal(groups[1].entries.length,2);
   assert.ok(groups.slice(1).every(g=>g.drink));
 }
});

test('Caldos, sopitas y consomés comparten la barra de Sopa y mantienen sus nombres',async()=>{
 const {foodSections,foods}=await import('../worker/model.js');
 const names=['Caldo','Caldito calentito','Sopa','Sopita de pollo','Consomé','Consome','Consomés','Calditos','Sopitas'];
 const s=newGroup();
 edit(s,'f1',names.map((name,i)=>item('dish-'+i,name)));
 const [{groups}]=foodSections([shared(s)]);
 assert.equal(groups.length,1);
 assert.equal(foods[groups[0].id][0],'Sopa');
 assert.equal(groups[0].entries.length,names.length-1); // Consomé y Consome ya se unifican por tilde.
 assert.ok(groups[0].entries.some(e=>e.item.text==='Caldito calentito'));
});

test('Vino, champán y sidra tienen barras propias y la gráfica respeta los nombres',async()=>{
 const model=await import('../worker/model.js');
 const s=newGroup();
 edit(s,'f1',[],{items:{primero:[item('a','Consomé'),item('b','Sopita')],maridajes:[item('c','Vino tinto'),item('d','Champán'),item('e','Sidra natural'),item('f','Cava')]}});
 const meals=[shared(s)];
 const groups=model.foodSections(meals)[0].groups;
 assert.deepEqual(groups.filter(g=>g.drink).map(g=>model.foods[g.id][0]).sort(),['Champán','Sidra','Vino']);
 const source=await (await import('node:fs/promises')).readFile('public/app.js','utf8');
 const html=(await import('node:vm')).runInNewContext(source.slice(source.indexOf('function dailyFoods('),source.indexOf("document.addEventListener('change',async"))+';dailyFoods(meals)',{...model,supportIcon:'♡',day:'31',typeNames:{lunch:'Comida'},meals,esc:v=>v});
 for(const name of ['Consomé','Sopita','Vino tinto','Champán','Sidra natural','Cava'])assert.ok(html.includes('<span>'+name+'</span>'),name);
 assert.ok(html.includes('champan-icon')&&html.includes('sidra-icon'));
});
test('Huevos rellenos y paté usan sus iconos sin cambiar los nombres ni otros platos',async()=>{
 const model=await import('../worker/model.js');
 const s=newGroup();
 const dishes=['Huevos rellenos de atún','Huevo relleno de paté','Paté de campaña','Pate de aceitunas','Patés variados','Huevos fritos','Tortilla de patatas','Jamón'];
 edit(s,'f1',dishes.map((name,i)=>item('dish-'+i,name)));
 const meals=[shared(s)];
 const source=await (await import('node:fs/promises')).readFile('public/app.js','utf8');
 const html=(await import('node:vm')).runInNewContext(source.slice(source.indexOf('function dailyFoods('),source.indexOf("document.addEventListener('change',async"))+';dailyFoods(meals)',{...model,supportIcon:'♡',day:'31',typeNames:{lunch:'Comida'},meals,esc:v=>v});
 for(const [i,name] of dishes.entries()){
   const row=html.split('<article class="food-row">').find(row=>row.includes('<span>'+name+'</span>'));
   assert.ok(row,name);
   if(i<2)assert.match(row,/<i class="huevos-rellenos-icon"/);
   else if(i<5)assert.match(row,/<i class="pate-icon"/);
   else assert.doesNotMatch(row,/<i class="(?:huevos-rellenos|pate)-icon"/);
 }
});
test('Zumos y refrescos se ven en barras de bebidas separadas',async()=>{
 const {foodSections,foods}=await import('../worker/model.js');
 const s=newGroup();
 edit(s,'f1',[],{items:{primero:[item('x','Zumo de piña'),item('y','Coca-Cola')]}});
 const [{groups}]=foodSections([shared(s)]);
 assert.deepEqual(groups.map(g=>foods[g.id][0]),['Refrescos','Zumos']);
 assert.ok(groups.every(g=>g.drink));
});

test('Postres separa los dulces y frutas del resto de cada turno antes de Bebidas',async()=>{
 const model=await import('../worker/model.js');
 const s=newGroup();
 s.foodLabels={'dish:macedonia':model.foodIndex('Café')};
 assert.equal(model.foodIndex('Medonia'),model.foodIndex('Macedonia'));
 for(const type of ['lunch','dinner']){
   const items={primero:[item('a','Queso manchego')],postre:[item('b','Queso con miel'),item('c','Macedonia'),item('d','Tarta de chocolate'),item('e','Flan')],maridajes:[item('f','Sidra')]};
   applyAction(s,{type:'setMeal',mealId:'31-'+type,expectedVersion:0,fields:{},items},actor('f1'));
 }
 const meals=statisticsSnapshot(s,actor('f1')).meals.filter(m=>m.day==='31');
 const source=await (await import('node:fs/promises')).readFile('public/app.js','utf8');
 const html=(await import('node:vm')).runInNewContext(source.slice(source.indexOf('function dailyFoods('),source.indexOf("document.addEventListener('change',async"))+';dailyFoods(meals)',{...model,supportIcon:'♡',day:'31',typeNames:{lunch:'Comida',dinner:'Cena'},meals,esc:v=>v});
 assert.equal((html.match(/class="vote-btn stats-vote/g)||[]).length,12);
 assert.ok(html.includes('data-meal="31-lunch"')&&html.includes('data-meal="31-dinner"'));
 const sections=html.split('<section class="food-section">').slice(1);
 assert.equal(sections.length,2);
 for(const section of sections){
   const parts=section.split(/>Postres<\/h4>|>Bebidas<\/h4>/);
   assert.equal(parts.length,3);assert.match(parts[0],/Queso manchego/);
   for(const name of ['Queso con miel','Macedonia','Tarta de chocolate','Flan'])assert.ok(parts[1].includes(name));
   assert.match(parts[1],/macedonia-icon[^>]*escalivada-macedonia.webp[^>]*right center[^>]*><\/i>\s*<div><span>Macedonia/);
   assert.match(parts[2],/Sidra/);
 }
});

test('El selector sigue abierto al cambiar de barra y permite rectificar',async()=>{
 const model=await import('../worker/model.js');
 const state=newGroup();
 const name='Hummus de mejillones';
 edit(state,'f1',[item('a',name)]);
 const source=await (await import('node:fs/promises')).readFile('public/app.js','utf8');
 let change,select,group;
 const render=()=>{
   const meal=shared(state,'f1');
   const dish=meal.families[0].items.aperitivos[0];
   assert.equal(dish.votes,1);
   group={open:false};
   select={dataset:{food:name,slot:'lunch-aperitivos',previous:String(dish.food)},matches:()=>true,closest:()=>group,focus(){},scrollIntoView(){}};
 };
 render();
 const env={document:{addEventListener:(_,fn)=>change=fn},app:{querySelectorAll:()=>[select]},busy:false,access:{},statisticsRevision:0,accept(){},render,toast(){},request:async(_,{action})=>{
   applyAction(state,action,actor('f1'));
   return {revision:1,statistics:{}};
 }};
 (await import('node:vm')).runInNewContext(source.slice(source.indexOf("document.addEventListener('change',async"),source.indexOf('function renderStatistics()')),env);
 for(const label of ['Marisco','Legumbres','Marisco']){
   select.value=String(model.foodIndex(label==='Marisco'?'Langostinos':'Hummus'));
   await change({target:select});
   assert.equal(group.open,true);
   assert.equal(model.foods[select.dataset.previous][0],label);
   assert.ok(!select.disabled);
 }
});

test('Los corazones de aperitivos iguales distinguen comida y cena y conservan la familia de destino',async()=>{
 const model=await import('../worker/model.js');
 const s=newGroup();
 for(const type of ['lunch','dinner']){
   applyAction(s,{type:'setMeal',mealId:'31-'+type,expectedVersion:0,fields:{},items:{aperitivos:[item('n','Nachos')]}},actor('f1'));
 }
 const source=await (await import('node:fs/promises')).readFile('public/app.js','utf8');
 const render=()=>(statisticsSnapshot(s,actor('f2')).meals.filter(m=>m.day==='31'));
 const html=(await import('node:vm')).runInNewContext(source.slice(source.indexOf('function dailyFoods('),source.indexOf("document.addEventListener('change',async"))+';dailyFoods(meals)',{...model,supportIcon:'♡',day:'31',typeNames:{lunch:'Comida',dinner:'Cena'},meals:render(),esc:v=>v});
 const buttons=[...html.matchAll(/data-do="vote" data-meal="([^"]+)" data-name="Nachos" data-family="([^"]+)" data-course="([^"]+)" data-item="([^"]+)"/g)];
 assert.equal(buttons.length,2);
 assert.ok(!html.includes('data-food='));
 const [,mealId,targetFamilyId,course,itemId]=buttons.find(b=>b[1]==='31-dinner');
 for(const voted of [true,false]){
   applyAction(s,{type:'voteDish',mealId,targetFamilyId,course,itemId,voted},actor('f2'));
   assert.deepEqual(model.foodSections(render())[0].groups[0].entries.map(e=>e.item.votes),[1,voted?2:1]);
 }
});
