import {DAYS,COURSES,coursesForMeal,itemsFromText,normalizedDish,foods,foodSections,votingDishes} from './model.js';
import {API_BASE} from './config.js';
import {shoppingDays,shoppingChoice} from './shopping.js';
import {playArrivalIntro} from './arrival.js';
import {createMenuTutorial} from './tutorial.js';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const typeNames={breakfast:'Desayuno',lunch:'Comida',dinner:'Cena'},icons={breakfast:'<i class="kawaii-sticker sticker-cup"></i>',lunch:'<i class="kawaii-sticker sticker-sun"></i>',dinner:'<i class="kawaii-sticker sticker-moon"></i>'};
const storage='hondomenu-login-v1',modal=$('#modal'),app=$('#app');
let access=null,state=null,revision=-1,day='31',mealType='dinner',busy=false,online=true,toastTimer,profileVersion=0;
const drafts=new Map();

const splashMinimum=new Promise(resolve=>setTimeout(resolve,3000));
async function finishBootSplash(){
  await splashMinimum;
  const splash=$('#boot-splash');
  if(splash){
    splash.classList.add('is-leaving');
    await new Promise(resolve=>setTimeout(resolve,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:280));
    splash.remove();
  }
  document.documentElement.classList.remove('is-loading');app.inert=false;app.removeAttribute('aria-hidden');
  $('meta[name="theme-color"]')?.setAttribute('content','#174c42');
}

let arrivalFinished=Promise.resolve();
const tutorial=createMenuTutorial({getContext:()=>access?.token&&state?{roomId:access.roomId,familyId:state.family.id}:null,onPreferenceError:()=>toast('No se pudo recordar la opción del tutorial en este dispositivo.')});
async function maybeShowTutorial(){
  const expected=access?.roomId+':'+access?.familyId;await arrivalFinished;
  if(!state||!access?.token||expected!==access.roomId+':'+access.familyId||modal.open)return;
  tutorial.start({automatic:true});
}
let view='menu',statistics=null,statisticsRevision=-1,statisticsRenderedRevision=-1,dayTransition=null,shoppingRoom=null,shoppingError='';
let shoppingChoices={},shoppingChecked=new Set();
let menuHintsRequest=null;
const proposalPanels=new Set(),closedProposalPanels=new Set();
let menuProposalsError='';
const navigation=$('#navigation');

function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),6500);}
function saveAccess(){try{localStorage.setItem(storage,JSON.stringify(access));}catch{toast('No se pudo recordar la sesión. Podrás volver a entrar con tu palabra de acceso.');}}
async function request(path,body,token=access?.token,signal){
  let response;try{response=await fetch(API_BASE+path,{signal,cache:'no-store',method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});}catch{throw new Error(body?'No se ha podido guardar. Comprueba tu conexión e inténtalo de nuevo.':'No se pudo cargar la información. Comprueba tu conexión e inténtalo de nuevo.');}
  let data;try{data=await response.json();}catch{throw new Error('No se pudo conectar con el menú.');}
  if(!response.ok){const e=new Error(data.error||'No se pudo completar la operación.');e.status=response.status;e.mealId=data.mealId;throw e;}return data;
}
function accept(data){if(data.revision>=revision){if(data.revision>statisticsRevision){statistics=null;statisticsRenderedRevision=-1;}state=data.state;revision=data.revision;access.admin=!!data.admin;access.familyId=data.familyId;}online=true;}
async function refresh(renderChanges=true){if(!access?.token||!state||busy||document.hidden||tutorial.isOpen())return;if(view==='statistics'||view==='shopping'){try{await loadStatistics(renderChanges);}catch{online=false;sync();}return;}try{const data=await request(`/api/groups/${access.roomId}`);const changed=JSON.stringify(data.state)!==JSON.stringify(state);accept(data);if(changed&&renderChanges&&!modal.open&&!navigation?.open&&!tutorial.isOpen()&&!document.activeElement?.closest('form'))render();else sync();void loadMenuHints();}catch(e){if(e.status===401){forgetSession();render();toast('Vuelve a entrar con tu palabra de acceso.');}else{online=false;sync();}}}
const button=(label,action,classes='btn',attrs='')=>`<button type="button" class="${classes}" data-do="${action}" ${attrs}>${label}</button>`;
const errorNode='<p id="form-error" class="form-error" role="alert"></p>';
function headerDescription(){return {'31':'Cena de Nochevieja junto al ventanal, con uvas y la sierra de Madrid al atardecer','1':'Mesa familiar en el porche de una casa rural con vistas a la sierra de Madrid','2':'Cazuela y pan junto a un ventanal con vistas a la sierra de Madrid','3':'Desayuno de café y tostadas al amanecer con vistas a la sierra de Madrid'}[day];}
function headerActions(){return !state?'':`<button class="family-pill" data-do="profile" aria-label="Datos de mi familia"><span class="family-dot ${state.family.id}" aria-hidden="true"></span>${esc(state.family.name)}</button>`;}

function cancelDayTransition(){
  const current=dayTransition;if(!current)return;dayTransition=null;
  current.animations.forEach(animation=>{try{animation.cancel();}catch{}});
  current.previous.remove();current.header.classList.remove('day-transition');
}
function animateDayTransition(previous,direction,colors,previousDay){
  const header=$('.calendar-image'),art=header?.querySelector('.calendar-art');
  if(!previous||!header||!art||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||typeof art.animate!=='function')return;
  previous.removeAttribute('role');previous.removeAttribute('aria-label');previous.setAttribute('aria-hidden','true');previous.classList.add('day-art-previous');
  header.classList.add('day-transition');header.prepend(previous);
  const current={header,previous,animations:[]};dayTransition=current;
  const timing={duration:320,easing:'ease-in-out'};
  const run=(node,frames)=>{if(typeof node?.animate==='function')current.animations.push(node.animate(frames,timing));};
  try{
    run(previous,[{opacity:1,transform:'translateX(0) scale(1)'},{opacity:0,transform:`translateX(${-direction*5}%) scale(1.025)`}]);
    run(art,[{opacity:0,transform:`translateX(${direction*5}%) scale(1.025)`},{opacity:1,transform:'translateX(0) scale(1)'}]);
    if(colors){
      run($(`[data-do="day"][data-day="${previousDay}"]`),[colors.active,colors.idle]);
      run($('.date-tab.active'),[colors.idle,colors.active]);
    }
    Promise.allSettled(current.animations.map(animation=>animation.finished)).then(()=>{if(dayTransition===current)cancelDayTransition();});
  }catch{if(dayTransition===current)cancelDayTransition();}
}
function selectDay(next){
  const selected=DAYS.find(d=>d.id===next);if(!selected||next===day)return;
  cancelDayTransition();
  const previousDay=day,previous=$('.calendar-art')?.cloneNode(false),direction=DAYS.findIndex(d=>d.id===next)>DAYS.findIndex(d=>d.id===day)?1:-1;
  let colors=null;
  if(typeof window.getComputedStyle==='function'){
    const active=$('.date-tab.active'),idle=$(`[data-do="day"][data-day="${next}"]`);
    if(active&&idle){const color=node=>{const style=window.getComputedStyle(node);return {backgroundColor:style.backgroundColor,color:style.color};};colors={active:color(active),idle:color(idle)};}
  }
  day=next;mealType=selected.meals.find(([type,name])=>type==='lunch'&&name)?.[0]??selected.meals.find(([,name])=>name)[0];
  render();animateDayTransition(previous,direction,colors,previousDay);
}
let imageGesture=null;
document.addEventListener('pointerdown',event=>{
  if(event.isPrimary===false){imageGesture=null;return;}
  const art=event.target.closest('.calendar-art');if(!art||event.button!==0)return;
  imageGesture={id:event.pointerId,x:event.clientX,y:event.clientY,at:performance.now(),width:art.getBoundingClientRect().width};
  try{art.setPointerCapture(event.pointerId);}catch{}
});
document.addEventListener('pointermove',event=>{
  if(!imageGesture||imageGesture.id!==event.pointerId)return;
  const dx=Math.abs(event.clientX-imageGesture.x),dy=Math.abs(event.clientY-imageGesture.y);
  if(dy>14&&dy>dx*1.1)imageGesture=null;
});
document.addEventListener('pointercancel',()=>{imageGesture=null;});
document.addEventListener('pointerup',event=>{
  const gesture=imageGesture;if(!gesture||gesture.id!==event.pointerId)return;imageGesture=null;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y,threshold=Math.min(80,Math.max(44,gesture.width*.12));
  if(performance.now()-gesture.at>1100||Math.abs(dx)<threshold||Math.abs(dx)<Math.abs(dy)*1.35)return;
  const index=DAYS.findIndex(d=>d.id===day),next=DAYS[index+(dx<0?1:-1)];
  if(next)selectDay(next.id);
});
function navigationButton(){return state?'<button type="button" class="navigation-toggle" data-do="navigation" aria-label="Abrir menú" aria-controls="navigation" aria-expanded="false"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>':'';}
function openNavigation(){
  if(!state||busy)return;
  const entries=[['menu','Menús'],['profile','Mi familia'],['statistics','Ver platos para votar'],['shopping','Lista de la compra'],['arrival','Ver llegada'],['tutorial','Ver tutorial']];
  navigation.innerHTML=`<div class="navigation-head"><h2 id="navigation-title">HondoMenú</h2>${button('×','navigation-close','icon-btn','aria-label="Cerrar menú"')}</div><p class="navigation-family">${esc(state.family.name)}</p><nav aria-label="Principal">${entries.map(([action,label])=>button(label,action,'navigation-item',view===action?'aria-current="page"':'')).join('')}</nav>`;
  navigation.showModal();$('.navigation-toggle')?.setAttribute('aria-expanded','true');
}
navigation?.addEventListener('close',()=>$('.navigation-toggle')?.setAttribute('aria-expanded','false'));
navigation?.addEventListener('click',event=>{if(event.target===navigation){const rect=navigation.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)navigation.close();}});
function statusFooter(){return '<p class="session-status" id="sync-text"></p>';}
function illustratedHeader(){return `<header class="calendar" aria-label="Del 31 de diciembre al 3 de enero"><div class="calendar-image">${navigationButton()}<div class="calendar-art daily-art day-${day}" role="img" aria-label="${esc(headerDescription())}"></div>${state?`<div id="header-actions" class="hero-actions">${headerActions()}</div>`:''}</div><nav class="date-tabs" aria-label="Día de la estancia">${DAYS.map(d=>`<button class="date-tab ${d.id===day?'active':''}" data-do="day" data-day="${d.id}" aria-pressed="${d.id===day}" aria-label="${d.label}"><strong>${d.number}</strong><span>${d.month.slice(0,3).toLowerCase()}</span></button>`).join('')}</nav></header>`;}
function render(){
  cancelDayTransition();
  app.setAttribute('aria-busy','false');
  if(!state){app.innerHTML=`${illustratedHeader()}<section class="entry-card"><h1>Entrar en mi familia</h1><p>Escribe la palabra de acceso de tu familia.</p><form id="login-form"><label class="field"><span>Palabra de acceso</span><input name="word" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="256" required placeholder="Vuestra palabra"></label>${errorNode}<button class="btn wide" type="submit">Entrar</button></form><button class="text-btn" type="button" data-do="arrival">Volver a ver la llegada</button></section>`;return;}

  if(view==='statistics'){renderStatistics();return;}
  if(view==='shopping'){renderShopping();return;}
  const currentDay=DAYS.find(d=>d.id===day);
  if(!currentDay.meals.some(([type,name])=>type===mealType&&name))mealType=currentDay.meals.find(([,name])=>name)[0];
  app.innerHTML=`${illustratedHeader()}<div class="family-strip"><h1>¿Qué queremos comer?</h1></div><nav class="meal-tabs" aria-label="Desayuno, comida o cena">${currentDay.meals.map(([type,name])=>`<button class="meal-tab ${mealType===type?'active':''}" data-do="meal" data-type="${type}" aria-pressed="${mealType===type}" ${name?'':'disabled aria-disabled="true"'}><span aria-hidden="true">${icons[type]}</span>${typeNames[type]}</button>`).join('')}</nav>${mealForm(state.meals.find(m=>m.id===`${day}-${mealType}`))}${statusFooter()}`;
  sync();fitDishInputs();void loadMenuHints();
}
function coursePlaceholder(course){return course==='breakfast'?'Añade aquí lo que te gusta desayunar':course==='maridajes'?'Añade aquí las bebidas para acompañar el menú':'Añade aquí los platos que más te gustan';}
function emptyCourseHint(course,mealId,items){
  if(items.some(item=>item.text.trim()))return '';
  const shared=statisticsRevision>=revision&&statistics?.meals.find(meal=>meal.id===mealId)?.families.some(family=>family.id!==state.family.id&&(family.items[course]??[]).some(item=>!item.excluded&&item.text.trim()));
  if(shared)return `<div class="dish-empty dish-inspiration"><span class="kawaii-empty-art" aria-hidden="true"></span><button type="button" class="dish-empty-add" data-do="add-dish">Añade los platos que más te gustan.</button><p>Si no se te ocurre nada, que sepas que alguien ya ha pensado en algo. Puedes verlo en <a href="#voting-dishes" data-do="statistics" data-meal="${mealId}" data-course="${course}">ver platos para votar</a>.</p></div>`;
  return items.length?'':`<button type="button" class="dish-empty" data-do="add-dish"><span class="kawaii-empty-art" aria-hidden="true"></span>${coursePlaceholder(course)}</button>`;
}
function updateEmptyCourseHints(){
  const form=$('#meal-form');if(!form)return;
  for(const section of form.querySelectorAll('.dish-course')){
    const items=[...section.querySelectorAll('.dish-text')].map(input=>({text:input.value}));
    const slot=section.querySelector('.dish-empty-slot'),html=emptyCourseHint(section.dataset.course,form.dataset.meal,items);
    if(slot.innerHTML!==html)slot.innerHTML=html;
  }
}
function loadMenuHints(){
  if(!access?.token||!state||view!=='menu')return Promise.resolve();
  if(statistics&&statisticsRevision>=revision){updateEmptyCourseHints();updateCourseProposals();return Promise.resolve();}
  if(menuHintsRequest?.session===access&&menuHintsRequest.generation===statsGeneration)return menuHintsRequest.promise;
  const pending={session:access,generation:statsGeneration};menuHintsRequest=pending;
  menuProposalsError='';
  pending.promise=loadStatistics(false).then(()=>{if(view==='menu')updateEmptyCourseHints();}).catch(e=>{
    if(pending.session!==access||pending.generation!==statsGeneration)return;
    menuProposalsError='No se han podido cargar las propuestas.';
    if(view==='menu')updateCourseProposals();
  }).finally(()=>{if(menuHintsRequest===pending)menuHintsRequest=null;});
  return pending.promise;
}
function otherCourseProposals(mealId,course){
  const meal=statistics?.meals.find(meal=>meal.id===mealId);
  return meal?votingDishes({...meal,families:meal.families.filter(family=>family.id!==state.family.id)},course):[];
}
function proposalsOpen(mealId,course){
  const key=`${mealId}:${course}`;
  return proposalPanels.has(key)||!closedProposalPanels.has(key)&&otherCourseProposals(mealId,course).length>0;
}
function proposalToggleLabel(mealId,course){
  if(statistics&&statisticsRevision>=revision&&!otherCourseProposals(mealId,course).length)return 'No hay propuestas';
  return proposalsOpen(mealId,course)?'Ocultar propuestas':'Ver otras propuestas';
}
function proposalHeading(course){return {breakfast:'Otras propuestas de desayuno',aperitivos:'Otras propuestas de aperitivos',primero:'Otras propuestas de primero',segundo:'Otras propuestas de segundo',postre:'Otras propuestas de postre',maridajes:'Otras propuestas de maridajes'}[course];}
function courseProposalsContent(course,mealId){
  if(!statistics||statisticsRevision<revision)return menuProposalsError
    ?`<p role="alert">${menuProposalsError}</p>${button('Reintentar','retry-proposals','text-btn')}`
    :'<p role="status">Cargando las propuestas…</p>';
  const rows=otherCourseProposals(mealId,course);
  return `${rows.length?rows.map(({item,familyId})=>`<div class="food-row proposal-row">${dishFoodIcon(item)}<div><span>${esc(item.text)}</span>${dishAttribution(statistics.meals,mealId,course,item,state.family.id)}</div>${dishVoteButton(item,familyId,mealId,course)}</div>`).join(''):'<p>Todavía no hay propuestas de otras familias en este apartado.</p>'}
    ${rows.length?'<p class="proposal-help">Pulsa el corazón para apoyar un plato.</p>':''}
    <a class="proposal-all" href="#voting-dishes" data-do="statistics" data-meal="${mealId}" data-course="${course}">Ver todos los platos para votar →</a>`;
}
function courseProposals(course,mealId){
  const opened=proposalsOpen(mealId,course);
  return `<section class="course-proposals" id="proposals-${mealId}-${course}" data-meal="${mealId}" data-course="${course}" aria-labelledby="proposals-title-${mealId}-${course}" ${opened?'':'hidden'}><h3 id="proposals-title-${mealId}-${course}">${proposalHeading(course)}</h3><div class="course-proposals-content">${opened?courseProposalsContent(course,mealId):''}</div></section>`;
}
function updateCourseProposals(focused=null){
  focused??=document.activeElement?.closest?.('.course-proposals')&&document.activeElement.dataset?.do==='vote'?{...document.activeElement.dataset}:null;
  for(const panel of document.querySelectorAll('.course-proposals')){
    const {meal,course}=panel.dataset,opened=proposalsOpen(meal,course);
    panel.hidden=!opened;
    const toggle=panel.closest('.dish-course').querySelector('[data-do="course-proposals"]');
    toggle.setAttribute('aria-expanded',String(opened));
    toggle.textContent=proposalToggleLabel(meal,course);
    if(opened){
      const content=panel.querySelector('.course-proposals-content'),html=courseProposalsContent(course,meal);
      if(content.innerHTML!==html)content.innerHTML=html;
    }
  }
  if(focused)[...document.querySelectorAll('.course-proposals [data-do="vote"]')].find(button=>button.dataset.meal===focused.meal&&button.dataset.course===focused.course&&button.dataset.name===focused.name)?.focus({preventScroll:true});
}
function toggleCourseProposals(target){
  if(busy)return;
  const section=target.closest('.dish-course'),mealId=target.closest('#meal-form')?.dataset.meal;
  if(!section||!mealId)return;
  const key=`${mealId}:${section.dataset.course}`;
  if(proposalsOpen(mealId,section.dataset.course)){proposalPanels.delete(key);closedProposalPanels.add(key);}else{proposalPanels.add(key);closedProposalPanels.delete(key);}
  updateCourseProposals();void loadMenuHints();
}
function dishList(course,items,mealId){items=items.filter(item=>!item.excluded);return `<div class="field dish-course" data-course="${course}"><div class="course-heading"><span class="course-label" id="course-${course}">${course==='aperitivos'?'Tus aperitivos':COURSES[course]}</span><button type="button" class="course-proposals-toggle" data-do="course-proposals" aria-expanded="${proposalsOpen(mealId,course)}" aria-controls="proposals-${mealId}-${course}">${proposalToggleLabel(mealId,course)}</button></div><div class="dish-editor"><ul class="dish-list" aria-labelledby="course-${course}">${items.map(item=>`<li class="dish-row" data-item="${item.id}"><textarea class="dish-text" rows="1" maxlength="2000" aria-label="${COURSES[course]}: plato" placeholder="${coursePlaceholder(course)}">${esc(item.text)}</textarea><button type="button" class="dish-delete" data-do="delete-dish" aria-label="Borrar plato: ${esc(item.text)}">×</button></li>`).join('')}</ul><div class="dish-empty-slot">${emptyCourseHint(course,mealId,items)}</div><button type="button" class="add-dish" data-do="add-dish">${course==='maridajes'?'+ Añadir maridaje':'+ Añadir plato'}</button></div>${courseProposals(course,mealId)}</div>`;}
function mealForm(meal){
  const draft=drafts.get(meal.id),fields=draft?.fields??meal.fields,items=draft?.items??meal.items,courses=coursesForMeal(meal);
  const filled=courses.some(course=>(items?.[course]??[]).some(item=>!item.excluded&&item.text.trim()));
  return `<section class="menu-card" data-meal-type="${meal.type}"><div class="menu-heading"><div><p class="date-label">${DAYS.find(d=>d.id===meal.day).label}</p><h2>${esc(meal.name)}</h2></div><span class="save-state ${draft?.dirty?'unsaved':''}" id="save-state">${draft?.dirty?'Sin guardar':meal.version===0?'':filled?'Guardado':''}</span></div><p class="list-hint menu-vote-note"><strong>Al añadir un plato, ya le estás dando tu voto.</strong><span>Se cuenta al pulsar «Guardar todo».</span></p><form id="meal-form" data-meal="${meal.id}"><div class="course-grid ${meal.type==='breakfast'?'breakfast-grid':''}">${courses.map(course=>dishList(course,items?.[course]??itemsFromText(fields[course]??'',course),meal.id)).join('')}</div><p class="list-hint">${filled?'Puedes editar los platos o pulsar × para borrarlos.':'Pulsa en un apartado para añadir tus platos y después pulsa Guardar todo.'}</p><label class="field notes-field"><span>Algún detalle más <small>Opcional</small></span><textarea name="notes" maxlength="2000" rows="2" placeholder="Alternativas, ingredientes que preferís evitar…">${esc(fields.notes)}</textarea></label><div class="save-row"><p id="meal-message" role="status">${[...drafts.values()].some(d=>d.dirty)?'Hay cambios sin guardar. Guarda de una vez los menús de todos los días.':'Guardar todo guarda los menús de todos los días de vuestra familia.'}</p><button class="btn" type="submit">Guardar todo</button></div><p id="form-error" class="form-error" role="alert"></p></form></section>`;
}
function fitDishInputs(){document.querySelectorAll('.dish-text').forEach(input=>{input.style.height='auto';input.style.height=`${input.scrollHeight}px`;});}
let statsGeneration=0,statsError='';
async function openVoting(destination){
  const generation=++statsGeneration;
  view='statistics';statistics=null;statisticsRenderedRevision=-1;statsError='';
  render();window.scrollTo(0,0);
  try{
    await loadStatistics();
    if(generation!==statsGeneration||view!=='statistics')return;
    const row=destination?.meal&&destination?.course?[...app.querySelectorAll('.food-row')].find(row=>row.dataset.meal===destination.meal&&row.dataset.course===destination.course):null;
    if(row){row.focus({preventScroll:true});row.scrollIntoView({block:'center'});}
  }
  catch(e){
    if(generation!==statsGeneration||view!=='statistics'||statistics)return;
    if(e.status===401){forgetSession();render();toast(e.message);return;}
    statsError='No se han podido actualizar los platos.';
    online=false;renderStatistics();
  }
}
async function loadStatistics(renderChanges=true){
  const generation=statsGeneration,session=access;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  let data;
  try{data=await request(`/api/groups/${access.roomId}/statistics`,undefined,access.token,controller.signal);}
  finally{clearTimeout(timer);}
  if(generation!==statsGeneration||session!==access)return;
  if(data.revision<Math.max(revision,statisticsRevision)){
    if(!statistics)throw new Error('Actualiza los menús.');
    return;
  }
  statsError='';
  const changed=JSON.stringify(statistics)!==JSON.stringify(data.statistics)||!!shoppingError;shoppingError='';statistics=data.statistics;statisticsRevision=data.revision;online=true;menuProposalsError='';
  if(view==='menu')updateCourseProposals();
  if((view==='statistics'||view==='shopping')&&renderChanges&&!navigation?.open&&(changed||statisticsRenderedRevision!==statisticsRevision||view==='statistics'&&!$('#voting-dishes')||view==='shopping'&&!$('#shopping-days')))render();else sync();
}
const supportIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
function dishFoodIcon(item,id=item.food){
  const iconClass=['Zumos','Champán','Sidra','Nachos','Escalivada','Macedonia','Mango','Snacks','Granada','Perritos calientes','Gofres'].includes(foods[id][0])?normalizedDish(foods[id][0]).replaceAll(' ','-')+'-icon':'';
  const iconStyle=iconClass==='macedonia-icon'
    ? "background:url('./escalivada-macedonia.webp') right center / 200% 100% no-repeat"
    : `background-position:${id%6*20}% ${Math.floor(id/6)*20}%`;
  return `<i class="${iconClass}" aria-hidden="true" style="${iconStyle}"></i>`;
}
function dishVoteButton(item,familyId,mealId,course){
  const type=mealId.slice(mealId.indexOf('-')+1);
  const label=item.proposed?'Tu menú ya apoya':item.voted?'Retirar mi apoyo a':'Apoyar';
  return `<button type="button" class="vote-btn stats-vote ${item.voted?'voted':''}" ${item.proposed?'disabled':'data-do="vote"'} data-meal="${mealId}" data-name="${esc(item.text)}" data-family="${familyId}" data-course="${course}" data-item="${item.id}" aria-pressed="${item.voted}" aria-label="${label} ${esc(item.text)} · ${typeNames[type]} · ${item.votes} ${item.votes===1?'apoyo':'apoyos'}">${supportIcon}<span aria-hidden="true">${item.votes}</span></button>`;
}
const summaryCourseNames={breakfast:'Desayunos',aperitivos:'Aperitivos',primero:'Primeros',segundo:'Segundos',postre:'Postres',maridajes:'Maridajes'};
function dishAttribution(meals,mealId,course,item,ownFamilyId=null){
  const name=normalizedDish(item.text),meal=meals.find(meal=>meal.id===mealId);
  const families=meal?.families.filter(family=>(family.items[course]??[]).some(candidate=>!candidate.excluded&&normalizedDish(candidate.text)===name))??[];
  return families.length?`<small class="dish-attribution">${families.map(family=>family.id===ownFamilyId?`<span class="family-attribution-own">${esc(family.name)}</span>`:esc(family.name)).join(', ')}</small>`:'';
}
function dailyFoods(meals,expanded=false,ownFamilyId=null){
  const sections=foodSections(meals);
  const max=Math.max(1,...sections.flatMap(s=>s.groups.flatMap(g=>g.entries.map(e=>e.item.votes))));
  const opened=expanded?[...document.querySelectorAll('.food-group[open]')].map(el=>el.dataset.index):[];
  return `<section class="daily-popular" id="voting-dishes" data-day="${day}">
    <p class="daily-popular-hint">${DAYS.find(d=>d.id===day).label} · Tu menú ya cuenta. Pulsa ♡ para apoyar otros platos.</p>
    ${sections.map(({key,groups})=>{
      const rows=groups.flatMap(({id,drink,dessert,entries})=>entries.map(entry=>({...entry,id,drink,dessert})))
        .sort((a,b)=>Number(a.drink)-Number(b.drink)||Number(a.dessert)-Number(b.dessert)||b.item.votes-a.item.votes||a.item.text.localeCompare(b.item.text,'es'));
      return `<section class="food-section">
      <h3>${key==='aperitivos'?'Aperitivos':typeNames[key]}</h3>
      ${rows.map(({id,item,familyId,mealId,type,course,drink,dessert},index)=>{
      const rowKey=esc([mealId,course,familyId,item.id].join(':'));
      const [,color]=foods[id];
      const title=dessert&&!rows[index-1]?.dessert?'Postres':drink&&!rows[index-1]?.drink?'Bebidas':'';
      const context=key==='aperitivos'?typeNames[type]:course==='primero'||course==='segundo'?COURSES[course]:'';
      return `${title?`<h4 class="food-subheading">${title}</h4>`:''}<article class="food-row" data-meal="${mealId}" data-course="${course}" data-own-family="${!!item.proposed}" tabindex="-1">
        ${dishFoodIcon(item,id)}
        <div><span>${esc(item.text)}</span>${context?` <small>· ${context}</small>`:''}${dishAttribution(meals,mealId,course,item,ownFamilyId)}
        <span class="food-track" aria-hidden="true"><b style="width:${100*item.votes/max}%;background:${color}"></b></span></div>
        ${dishVoteButton(item,familyId,mealId,course)}
        ${item.proposed?`<details class="food-group" data-index="${rowKey}" ${opened.includes(rowKey)?'open':''}><summary>Ingrediente · ${foods[id][0]}</summary><label>Ingrediente principal<select data-slot="${type}-${course}" data-food="${esc(item.text)}" data-previous="${id}">${foods.map(([name],i)=>({name,i})).sort((a,b)=>a.name.localeCompare(b.name,'es',{sensitivity:'base'})).map(({name,i})=>`<option value="${i}" ${i===id?'selected':''}>${name}</option>`).join('')}</select></label></details>`:''}
        </article>`;
    }).join('')}</section>`;
    }).join('')||'<p>Aún no hay platos propuestos para este día.</p>'}</section>`;
}
document.addEventListener('change',async event=>{
  const select=event.target;
  if(!select.matches('select[data-food]'))return;
  const previous=Number(select.dataset.previous);
  if(busy){select.value=previous;return;}
  busy=true;select.disabled=true;
  try{
    const result=await request(`/api/groups/${access.roomId}/actions`,{action:{type:'classifyFood',name:select.dataset.food,index:Number(select.value),previous}});
    accept(result);
    if(result.revision>=statisticsRevision){statistics=result.statistics;statisticsRevision=result.revision;}
    render();
    // The dish can move to another bar or even another section.
    const updated=[...app.querySelectorAll('select[data-food]')].find(el=>
      el.dataset.food===select.dataset.food&&el.dataset.slot===select.dataset.slot);
    if(updated){
      updated.closest('.food-group').open=true;
      updated.focus({preventScroll:true});
      updated.scrollIntoView({block:'nearest'});
    }
    toast('Categoría guardada para este plato.');
  }catch(e){select.value=previous;toast(e.message);if(e.status===409)await loadStatistics().catch(()=>{});}
  finally{busy=false;select.disabled=false;}
});
function renderStatistics(){
  statisticsRenderedRevision=statisticsRevision;
  const meals=statistics?.meals.filter(m=>m.day===day);
  const pending=meals?.some(m=>drafts.get(m.id)?.dirty);
  app.innerHTML=`${illustratedHeader()}<section class="statistics-heading">${button('Volver al menú','menu','text-btn')}<h1>Alimentos del día</h1></section>
    ${pending?'<p class="voting-hint">Tienes cambios sin guardar. Aquí se muestran los menús guardados.</p>':''}
    ${meals?dailyFoods(meals,$('.daily-popular')?.dataset.day===day,state.family.id):statsError?`<p role="alert">${esc(statsError)}</p>${button('Reintentar','statistics')}`:'<p class="stats-loading" role="status">Cargando los menús de las familias…</p>'}${statusFooter()}`;
  sync();
}
function loadShoppingProgress(){
  if(shoppingRoom===access.roomId)return;shoppingRoom=access.roomId;shoppingChoices={};shoppingChecked=new Set();
  try{const saved=JSON.parse(localStorage.getItem(`hondomenu-shopping-v1:${shoppingRoom}`)||'null');
    if(saved?.choices&&typeof saved.choices==='object')shoppingChoices=Object.fromEntries(Object.entries(saved.choices).filter(([key,value])=>key.length<100&&typeof value==='string'&&value.length<=2000).slice(0,100));
    if(Array.isArray(saved?.checked))shoppingChecked=new Set(saved.checked.filter(value=>typeof value==='string'&&value.length<500).slice(0,1000));
  }catch{}
}
function saveShoppingProgress(){try{localStorage.setItem(`hondomenu-shopping-v1:${shoppingRoom}`,JSON.stringify({choices:shoppingChoices,checked:[...shoppingChecked]}));}catch{toast('No se pudo recordar la lista en este dispositivo.');}}
function renderShopping(){
  statisticsRenderedRevision=statisticsRevision;loadShoppingProgress();
  const days=statistics?shoppingDays(statistics.meals,DAYS,shoppingChoices):[];
  app.innerHTML=`${illustratedHeader()}<section class="shopping-heading"><h1>Lista de la compra</h1><p>A partir de los platos más apoyados de todas las familias.</p><p class="shopping-note">Ingredientes orientativos: revisad la receta y las cantidades según cuántos seáis. Los empates se añaden a la compra cuando elegís una opción.</p></section><p id="shopping-error" class="form-error" role="alert">${esc(shoppingError)}</p>${!statistics?'<p class="stats-loading" role="status">Cargando la lista de la compra…</p>':`<div class="shopping-days" id="shopping-days">${days.map(date=>`<section class="shopping-day" aria-labelledby="shopping-day-${date.id}"><h2 id="shopping-day-${date.id}">${date.label}</h2>${!date.hasVotes?'<p class="shopping-empty">Todavía no hay platos con votos para este día.</p>':''}${date.ties.map(tie=>`<fieldset class="shopping-tie"><legend>${typeNames[tie.type]} · ${summaryCourseNames[tie.course]}: empate</legend><p>Elige qué preparar para incluirlo en la compra.</p>${tie.winners.map(item=>`<label><input type="radio" name="choice-${esc(tie.key)}" data-shopping-choice="${esc(tie.key)}" value="${esc(shoppingChoice(item.text))}" ${shoppingChoices[tie.key]===shoppingChoice(item.text)?'checked':''}><span>${esc(item.text)} <small>(${item.votes} ${item.votes===1?'apoyo':'apoyos'})</small></span></label>`).join('')}</fieldset>`).join('')}${date.products.length?`<ul class="shopping-products">${date.products.map(product=>{const key=JSON.stringify([date.id,shoppingChoice(product.name)]);return `<li><label class="shopping-product ${shoppingChecked.has(key)?'is-bought':''}"><input type="checkbox" data-shopping-product="${esc(key)}" ${shoppingChecked.has(key)?'checked':''}><span><strong>${esc(product.name)}</strong><small>Para: ${product.dishes.map(esc).join(' · ')}</small></span></label></li>`;}).join('')}</ul>`:''}${date.review.length?`<div class="shopping-review"><h3>Ingredientes por concretar</h3><p>Revisad la receta de estos platos para completar la compra:</p><ul>${date.review.map(dish=>`<li>${esc(dish.text)}</li>`).join('')}</ul></div>`:''}${date.dishes.length?`<details class="shopping-dishes"><summary>Platos incluidos · ${date.dishes.length}</summary><ul>${date.dishes.map(dish=>`<li><span>${typeNames[dish.type]} · ${summaryCourseNames[dish.course]}</span> ${esc(dish.text)}</li>`).join('')}</ul></details>`:''}</section>`).join('')}</div>`}${statusFooter()}`;
  sync();
}
document.addEventListener('change',event=>{
  if(event.target.matches('[data-shopping-choice]')){const key=event.target.dataset.shoppingChoice,value=event.target.value;shoppingChoices[key]=value;saveShoppingProgress();renderShopping();[...document.querySelectorAll('[data-shopping-choice]')].find(input=>input.dataset.shoppingChoice===key&&input.value===value)?.focus({preventScroll:true});}
  if(event.target.matches('[data-shopping-product]')){const key=event.target.dataset.shoppingProduct;if(event.target.checked)shoppingChecked.add(key);else shoppingChecked.delete(key);event.target.closest('.shopping-product').classList.toggle('is-bought',event.target.checked);saveShoppingProgress();}
});
function sync(){const node=$('#sync-text');if(node)node.textContent=online?'Tu familia · sesión iniciada':'Sin conexión · tus cambios no se han guardado';}
function capture(form){
  const meal=state.meals.find(m=>m.id===form.dataset.meal),previous=drafts.get(meal.id),fields={notes:form.elements.namedItem('notes').value},items={};
  for(const section of form.querySelectorAll('.dish-course')){
    const course=section.dataset.course;
    items[course]=[...section.querySelectorAll('.dish-row')].map(row=>({id:row.dataset.item,text:row.querySelector('.dish-text').value,excluded:false}));
    fields[course]=items[course].map(item=>item.text).join('\n');
  }
  drafts.set(meal.id,{fields,items,baseVersion:previous?.baseVersion??meal.version,dirty:true});
  updateEmptyCourseHints();
  const status=$('#save-state');if(status){status.textContent='Sin guardar';status.classList.add('unsaved');}const message=$('#meal-message');if(message)message.textContent='Hay cambios sin guardar. Guarda de una vez los menús de todos los días.';
}
function editDish(target,operation){
  const form=target.closest('#meal-form'),section=target.closest('.dish-course');if(!form||!section)return;
  capture(form);const draft=drafts.get(form.dataset.meal),course=section.dataset.course,list=draft.items[course],row=target.closest('.dish-row'),index=row?list.findIndex(item=>item.id===row.dataset.item):-1;
  let focusId;
  if(operation==='add'){if(list.length>=50){toast('Cada apartado admite hasta 50 platos.');return;}const item={id:crypto.randomUUID(),text:'',excluded:false};list.splice(index<0?list.length:index+1,0,item);focusId=item.id;}
  if(operation==='delete'&&index>=0)list.splice(index,1);
  draft.fields[course]=list.map(item=>item.text).join('\n');render();
  if(focusId){const input=document.querySelector(`[data-item="${focusId}"] .dish-text`);input?.focus();}
}
function showModal(title,content){$('#modal-content').innerHTML=`<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2>${button('×','close','icon-btn','aria-label="Cerrar"')}</div><div class="modal-body">${content}</div>`;if(!modal.open)modal.showModal();}
function closeModal(){modal.close();}
function profile(){profileVersion=state.family.version;const f=state.family;showModal('Nuestra familia',`<form id="profile-form"><label class="field"><span>Nombre de la familia</span><input name="name" readonly maxlength="50" value="${esc(f.name)}"></label><div class="field-row"><label class="field"><span>Adultos</span><input type="number" min="0" max="50" name="adults" required value="${f.adults}"></label><label class="field"><span>Niños</span><input type="number" min="0" max="50" name="children" required value="${f.children}"></label></div><label class="field"><span>Alergias, intolerancias o preferencias</span><textarea name="notes" maxlength="1000" rows="3">${esc(f.notes)}</textarea></label>${errorNode}<div class="modal-actions"><button class="btn" type="submit">Guardar familia</button></div></form><div class="family-session">${button('Cerrar sesión','logout','text-btn')}</div>`);}
function forgetSession(){statsGeneration++;proposalPanels.clear();closedProposalPanels.clear();menuProposalsError='';navigation?.close();shoppingRoom=null;shoppingChoices={};shoppingChecked=new Set();shoppingError='';tutorial.close({remember:false});access=null;state=null;revision=-1;view='menu';statistics=null;statisticsRevision=-1;statisticsRenderedRevision=-1;drafts.clear();try{localStorage.removeItem(storage);}catch{}}
async function logout(){if(busy)return;busy=true;try{await request('/api/logout',{});}catch{}finally{busy=false;forgetSession();history.replaceState(null,'',location.pathname+location.search);closeModal();render();toast('Sesión cerrada');}}
document.addEventListener('input',event=>{
  const form=event.target.closest('#meal-form');if(!form)return;capture(form);
  if(event.target.matches('.dish-text')&&/[\r\n]/.test(event.target.value)){
    const course=event.target.closest('.dish-course').dataset.course,draft=drafts.get(form.dataset.meal),list=draft.items[course],index=list.findIndex(item=>item.id===event.target.closest('.dish-row').dataset.item),parts=event.target.value.split(/\r?\n/);
    if(list.length+parts.length-1>50){toast('Cada apartado admite hasta 50 platos.');return;}
    list[index].text=parts.shift();list.splice(index+1,0,...parts.map(value=>({id:crypto.randomUUID(),text:value,excluded:false})));draft.fields[course]=list.map(item=>item.text).join('\n');render();
  }else fitDishInputs();
});
document.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&event.target.matches('.dish-text')){event.preventDefault();editDish(event.target,'add');}});
document.addEventListener('click',async event=>{
  const target=event.target.closest('[data-do]');if(!target||target.disabled)return;const d=target.dataset;
  if(d.do==='retry-start'){target.disabled=true;target.textContent='Conectando…';await init();return;}
  if(d.do==='navigation')return openNavigation();
  if(d.do==='navigation-close')return navigation.close();
  if(target.closest('#navigation'))navigation.close();
  if(d.do==='close')return closeModal();
  if(d.do==='arrival'){arrivalFinished=playArrivalIntro({replay:true});return arrivalFinished;}
  if(d.do==='tutorial'){if(busy)return;if(view!=='menu'){view='menu';render();}return tutorial.start();}
  if(d.do==='shopping'){if(busy)return;view='shopping';shoppingError='';render();window.scrollTo(0,0);try{await loadStatistics();}catch(e){if(e.status===401){forgetSession();render();}else{shoppingError=e.message;online=false;renderShopping();}}return;}
  if(d.do==='statistics'){event.preventDefault();if(!busy)return openVoting(d);return;}
  if(d.do==='menu'){view='menu';render();window.scrollTo(0,0);return;}
  if(d.do==='course-proposals')return toggleCourseProposals(target);
  if(d.do==='retry-proposals'){if(busy)return;menuProposalsError='';updateCourseProposals();return loadMenuHints();}
  if(d.do==='add-dish')return editDish(target,'add');
  if(d.do==='delete-dish')return editDish(target,'delete');
  if(d.do==='vote'){
    if(busy)return;busy=true;target.disabled=true;
    try{const result=await request(`/api/groups/${access.roomId}/actions`,{action:{type:'voteDish',name:d.name,mealId:d.meal,targetFamilyId:d.family,course:d.course,itemId:d.item,voted:target.getAttribute('aria-pressed')!=='true'}});accept(result);if(result.revision>=statisticsRevision){statistics=result.statistics;statisticsRevision=result.revision;}if(view==='menu'){updateEmptyCourseHints();updateCourseProposals(target.closest('.course-proposals')?d:null);sync();}else render();}
    catch(e){toast(e.message);if(e.status===409)try{await loadStatistics();}catch{}}finally{busy=false;target.disabled=false;}return;
  }
  if(d.do==='day')return selectDay(d.day);
  if(d.do==='meal'){if(!DAYS.find(d=>d.id===day).meals.some(([type,name])=>type===d.type&&name))return;mealType=d.type;return render();}
  if(d.do==='profile')return profile();
  if(d.do==='logout'){
    if([...drafts.values()].some(d=>d.dirty))return showModal('Salir de la familia',`<p>Hay cambios sin guardar. Si sales, se perderán.</p><div class="modal-actions">${button('Seguir editando','close','btn secondary')}${button('Salir sin guardar','logout-confirm')}</div>`);
    return logout();
  }
  if(d.do==='logout-confirm')return logout();
});
function menuBatches(){
  const changes=[...drafts].filter(([,d])=>d.dirty).map(([mealId,d])=>({mealId,fields:d.fields,items:d.items,expectedVersion:d.baseVersion}));
  const removed=new Set(),added=new Set();
  const names=items=>new Set(Object.values(items).flat().filter(i=>!i.excluded&&i.text.trim()).map(i=>normalizedDish(i.text)));
  for(const change of changes){
    const old=names(state.meals.find(m=>m.id===change.mealId).items),next=names(change.items);
    for(const name of old)if(!next.has(name))removed.add(name);
    for(const name of next)if(!old.has(name))added.add(name);
  }
  if(changes.length>1&&[...removed].some(name=>added.has(name)))return [changes];
  return changes.map(change=>[change]);
}
document.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target,submit=form.querySelector('[type=submit]');if(!submit||busy)return;submit.disabled=true;busy=true;
  try{
    const data=new FormData(form);
    if(form.id==='login-form'){
      const result=await request('/api/login',{word:data.get('word')},null);
      access={roomId:result.roomId,token:result.token,admin:false,familyId:result.familyId};revision=-1;drafts.clear();accept(result);saveAccess();history.replaceState(null,'',location.pathname+location.search);render();void maybeShowTutorial();return;
    }
    if(form.id==='meal-form'){
      capture(form);app.inert=true;app.setAttribute('aria-busy','true');submit.textContent='Guardando…';
      for(const batch of menuBatches()){
        try{
          const action=batch.length===1?{type:'setMeal',...batch[0]}:{type:'setMeals',meals:batch};
          const result=await request(`/api/groups/${access.roomId}/actions`,{action});
          accept(result);
          for(const change of batch)drafts.delete(change.mealId);
        }catch(e){e.mealId??=batch[0].mealId;throw e;}
      }
      render();toast('Todos vuestros menús están guardados');return;
    }
    let action;
    if(form.id==='profile-form')action={type:'family',expectedVersion:profileVersion,name:data.get('name'),adults:Number(data.get('adults')),children:Number(data.get('children')),notes:data.get('notes')};
    const result=await request(`/api/groups/${access.roomId}/actions`,{action});accept(result);
    closeModal();render();toast('Datos de familia guardados');
  }catch(e){
    if(e.status===409){busy=false;await refresh(false);if(form.id==='meal-form'){const draft=drafts.get(e.mealId);if(draft)draft.baseVersion=state.meals.find(m=>m.id===e.mealId).version;}else profileVersion=state.family.version;}
    let message=e.message;
    if(form.id==='meal-form'){
      render();
      const meal=state.meals.find(m=>m.id===e.mealId),date=DAYS.find(d=>d.id===meal?.day);
      message=`Quedan menús sin guardar${meal?` (${date.label} · ${typeNames[meal.type]})`:''}. ${e.message} Tus cambios pendientes se conservan; vuelve a pulsar «Guardar todo».`;
    }
    const node=$('#form-error');if(node)node.textContent=message;else toast(message);
  }finally{busy=false;submit.disabled=false;app.inert=false;app.setAttribute('aria-busy','false');}
});
window.addEventListener('beforeunload',event=>{if([...drafts.values()].some(d=>d.dirty)){event.preventDefault();event.returnValue='';}});
async function init(){
  try{
    try{access=JSON.parse(localStorage.getItem(storage)||'null');}catch{access=null;}
    if(location.hash)history.replaceState(null,'',location.pathname+location.search);
    if(access?.token){
      const controller=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),8000);
      try{
        const data=await request(`/api/groups/${access.roomId}`,undefined,access.token,controller.signal);
        accept(data);
      }catch(error){
        if(error.status===401||error.status===403||error.status===404)forgetSession();
        else throw error;
      }finally{clearTimeout(timeout);}
    }
    render();
  }catch{
    state=null;
    app.innerHTML='<section class="entry-card"><h1>HondoMenú</h1><p role="alert">No se pudo abrir el menú. Comprueba tu conexión y vuelve a intentarlo.</p><button class="btn" type="button" data-do="retry-start">Reintentar</button></section>';
  }finally{
    await finishBootSplash();
    app.setAttribute('aria-busy','false');
  }
  if(state)void maybeShowTutorial();
}
init();setInterval(()=>refresh(),6000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});window.addEventListener('online',()=>refresh());window.addEventListener('offline',()=>{online=false;sync();});
