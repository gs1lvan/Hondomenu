import {DAYS,COURSES} from './model.js';
import {API_BASE} from './config.js';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const typeNames={breakfast:'Desayuno',lunch:'Comida',dinner:'Cena'},icons={breakfast:'☕',lunch:'☀',dinner:'☾'};
const storage='hondomenu-login-v1',modal=$('#modal'),app=$('#app');
let access=null,state=null,revision=-1,day='31',mealType='lunch',busy=false,online=true,toastTimer,profileVersion=0;
const drafts=new Map();
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),6500);}
function saveAccess(){try{localStorage.setItem(storage,JSON.stringify(access));}catch{toast('No se pudo recordar la sesión. Podrás volver a entrar con tu usuario y contraseña.');}}
async function request(path,body,token=access?.token){
  let response;try{response=await fetch(API_BASE+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});}catch{throw new Error('No se ha podido guardar. Comprueba tu conexión e inténtalo de nuevo.');}
  let data;try{data=await response.json();}catch{throw new Error('No se pudo conectar con el menú.');}
  if(!response.ok){const e=new Error(data.error||'No se pudo completar la operación.');e.status=response.status;throw e;}return data;
}
function accept(data){if(data.revision>=revision){state=data.state;revision=data.revision;access.admin=!!data.admin;access.familyId=data.familyId;}online=true;}
async function refresh(renderChanges=true){if(!access?.token||busy||document.hidden)return;try{const data=await request(`/api/groups/${access.roomId}`);const changed=JSON.stringify(data.state)!==JSON.stringify(state);accept(data);if(changed&&renderChanges&&!modal.open&&!document.activeElement?.closest('form'))render();else sync();}catch(e){if(e.status===401){forgetSession();render();toast('Vuelve a entrar con tu usuario y contraseña.');}else{online=false;sync();}}}
const button=(label,action,classes='btn',attrs='')=>`<button type="button" class="${classes}" data-do="${action}" ${attrs}>${label}</button>`;
const errorNode='<p id="form-error" class="form-error" role="alert"></p>';
function headerDescription(){return {'31':'Nochevieja: uvas y una mesa festiva en la casa rural','1':'Año Nuevo: una comida en familia al amanecer','2':'2 de enero: cazuela, pan y un día tranquilo en el campo','3':'3 de enero: café y desayuno antes de despedirnos'}[day];}
function headerActions(){return !state?'':`<button class="family-pill" data-do="profile" aria-label="Datos de mi familia"><span class="family-dot ${state.family.id}" aria-hidden="true"></span>${esc(state.family.name)}</button>${button('Salir','logout','btn secondary small')}`;}

function illustratedHeader(){return `<header class="calendar" aria-label="Del 31 de diciembre al 3 de enero"><div class="calendar-art daily-art day-${day}" role="img" aria-label="${esc(headerDescription())}"></div><nav class="date-tabs" aria-label="Día de la estancia">${DAYS.map(d=>`<button class="date-tab ${d.id===day?'active':''}" data-do="day" data-day="${d.id}" aria-pressed="${d.id===day}" aria-label="${d.label}"><strong>${d.number}</strong><span>${d.month}</span></button>`).join('')}</nav></header>`;}
function render(){
  app.setAttribute('aria-busy','false');
  if(!state){app.innerHTML=`${illustratedHeader()}<section class="entry-card"><h1>Entrar en mi familia</h1><p>Escribe los apellidos de tu familia y vuestra contraseña.</p><form id="login-form"><label class="field"><span>Familia</span><input name="username" autocomplete="username" autocapitalize="words" autocorrect="off" spellcheck="false" maxlength="120" required placeholder="Apellidos de vuestra familia"></label><label class="field"><span>Contraseña</span><input name="password" type="password" autocomplete="current-password" maxlength="256" required></label>${errorNode}<button class="btn wide" type="submit">Entrar</button></form></section>`;return;}

  const currentDay=DAYS.find(d=>d.id===day),selectedName=currentDay.meals.find(([type])=>type===mealType)?.[1];
  app.innerHTML=`${illustratedHeader()}<div class="family-strip"><h1>¿Qué queremos comer?</h1><div id="header-actions">${headerActions()}</div></div><nav class="meal-tabs" aria-label="Desayuno, comida o cena">${currentDay.meals.map(([type,name])=>`<button class="meal-tab ${mealType===type?'active':''}" data-do="meal" data-type="${type}" aria-pressed="${mealType===type}"><span aria-hidden="true">${icons[type]}</span>${typeNames[type]}${name?'':'<small>No corresponde</small>'}</button>`).join('')}</nav>${selectedName?mealForm(state.meals.find(m=>m.id===`${day}-${mealType}`)):unavailable()}<div class="bottom-bar"><span id="sync-text"></span>${button('Salir','logout','text-btn')}${button('Mi familia','profile','text-btn')}</div>`;
  sync();
}
function unavailable(){return `<section class="unavailable"><span aria-hidden="true">${icons[mealType]}</span><h2>${typeNames[mealType]} · No corresponde</h2><p>${day==='31'?'Llegamos el 31 a las 12:00. Empezamos con la comida de recepción.':'Nos vamos el 3 a las 12:00. Ese día solo desayunamos.'}</p></section>`;}
function mealForm(meal){
  const draft=drafts.get(meal.id),fields=draft?.fields??meal.fields,courses=meal.type==='breakfast'?['breakfast']:['aperitivos','primero','segundo','postre'];
  const filled=courses.filter(key=>fields[key]?.trim()).length;
  return `<section class="menu-card"><div class="menu-heading"><div><p class="date-label">${DAYS.find(d=>d.id===meal.day).label}</p><h2>${esc(meal.name)}</h2></div><span class="save-state ${draft?.dirty?'unsaved':''}" id="save-state">${draft?.dirty?'Sin guardar':meal.version===0?'Menú inicial':filled?'Guardado':'Guardado sin platos'}</span></div><form id="meal-form" data-meal="${meal.id}"><div class="course-grid ${meal.type==='breakfast'?'breakfast-grid':''}">${courses.map(key=>`<label class="field"><span>${COURSES[key]}</span><textarea name="${key}" maxlength="2000" rows="${meal.type==='breakfast'?5:3}" placeholder="${key==='breakfast'?'Escribid lo que queréis desayunar…':'¿Qué os apetece?'}">${esc(fields[key])}</textarea></label>`).join('')}</div><label class="field notes-field"><span>Algún detalle más <small>Opcional</small></span><textarea name="notes" maxlength="2000" rows="2" placeholder="Alternativas, ingredientes que preferís evitar…">${esc(fields.notes)}</textarea></label><div class="save-row"><p id="meal-message" role="status">${draft?.dirty?'Tus cambios están pendientes de guardar.':'Podéis modificar este menú y guardar vuestra versión.'}</p><button class="btn" type="submit">${draft?.dirty?'Guardar cambios':`Guardar ${meal.type==='breakfast'?'desayuno':meal.type==='lunch'?'comida':'cena'}`}</button></div><p id="form-error" class="form-error" role="alert"></p></form></section>`;
}
function sync(){const node=$('#sync-text');if(node)node.textContent=online?'Tu familia · sesión iniciada':'Sin conexión · tus cambios no se han guardado';}
function capture(form){const meal=state.meals.find(m=>m.id===form.dataset.meal),previous=drafts.get(meal.id);const fields=Object.fromEntries(new FormData(form));drafts.set(meal.id,{fields,baseVersion:previous?.baseVersion??meal.version,dirty:true});const status=$('#save-state');if(status){status.textContent='Sin guardar';status.classList.add('unsaved');}const message=$('#meal-message');if(message)message.textContent='Tus cambios están pendientes de guardar.';}
function showModal(title,content){$('#modal-content').innerHTML=`<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2>${button('×','close','icon-btn','aria-label="Cerrar"')}</div><div class="modal-body">${content}</div>`;if(!modal.open)modal.showModal();}
function closeModal(){modal.close();}
function profile(){profileVersion=state.family.version;const f=state.family;showModal('Nuestra familia',`<form id="profile-form"><label class="field"><span>Nombre de la familia</span><input name="name" readonly maxlength="50" value="${esc(f.name)}"></label><div class="field-row"><label class="field"><span>Adultos</span><input type="number" min="0" max="50" name="adults" required value="${f.adults}"></label><label class="field"><span>Niños</span><input type="number" min="0" max="50" name="children" required value="${f.children}"></label></div><label class="field"><span>Alergias, intolerancias o preferencias</span><textarea name="notes" maxlength="1000" rows="3">${esc(f.notes)}</textarea></label>${errorNode}<div class="modal-actions"><button class="btn" type="submit">Guardar familia</button></div></form>`);}
function forgetSession(){access=null;state=null;revision=-1;drafts.clear();try{localStorage.removeItem(storage);}catch{}}
async function logout(){if(busy)return;busy=true;try{await request('/api/logout',{});}catch{}finally{busy=false;forgetSession();history.replaceState(null,'',location.pathname+location.search);closeModal();render();toast('Sesión cerrada');}}
document.addEventListener('input',event=>{const form=event.target.closest('#meal-form');if(form)capture(form);});
document.addEventListener('click',async event=>{
  const target=event.target.closest('[data-do]');if(!target||target.disabled)return;const d=target.dataset;
  if(d.do==='close')return closeModal();
  if(d.do==='day'){day=d.day;const available=DAYS.find(d=>d.id===day).meals;if(!available.find(([type,name])=>type===mealType&&name))mealType=available.find(([,name])=>name)[0];return render();}
  if(d.do==='meal'){mealType=d.type;return render();}
  if(d.do==='profile')return profile();
  if(d.do==='logout'){
    if([...drafts.values()].some(d=>d.dirty))return showModal('Salir de la familia',`<p>Hay cambios sin guardar. Si sales, se perderán.</p><div class="modal-actions">${button('Seguir editando','close','btn secondary')}${button('Salir sin guardar','logout-confirm')}</div>`);
    return logout();
  }
  if(d.do==='logout-confirm')return logout();
});
document.addEventListener('submit',async event=>{
  event.preventDefault();const form=event.target,submit=form.querySelector('[type=submit]');if(!submit||busy)return;submit.disabled=true;busy=true;
  try{
    const data=new FormData(form);
    if(form.id==='login-form'){
      const result=await request('/api/login',{username:data.get('username'),password:data.get('password')},null);
      access={roomId:result.roomId,token:result.token,admin:false,familyId:result.familyId};revision=-1;drafts.clear();accept(result);saveAccess();history.replaceState(null,'',location.pathname+location.search);render();return;
    }
    let action;
    if(form.id==='meal-form'){capture(form);const draft=drafts.get(form.dataset.meal);action={type:'setMeal',mealId:form.dataset.meal,fields:draft.fields,expectedVersion:draft.baseVersion};}
    if(form.id==='profile-form')action={type:'family',expectedVersion:profileVersion,name:data.get('name'),adults:Number(data.get('adults')),children:Number(data.get('children')),notes:data.get('notes')};
    const result=await request(`/api/groups/${access.roomId}/actions`,{action});accept(result);
    if(form.id==='meal-form'){drafts.delete(form.dataset.meal);render();toast('Vuestro menú está guardado');}
    else{closeModal();render();toast('Datos de familia guardados');}
  }catch(e){
    if(e.status===409){busy=false;await refresh(false);if(form.id==='meal-form'){const draft=drafts.get(form.dataset.meal);draft.baseVersion=state.meals.find(m=>m.id===form.dataset.meal).version;}else profileVersion=state.family.version;}
    const node=$('#form-error');if(node)node.textContent=e.message;else toast(e.message);
  }finally{busy=false;submit.disabled=false;}
});
window.addEventListener('beforeunload',event=>{if([...drafts.values()].some(d=>d.dirty)){event.preventDefault();event.returnValue='';}});
async function init(){
  try{access=JSON.parse(localStorage.getItem(storage)||'null');}catch{access=null;}
  // Old family links no longer grant access: this version always uses a login.
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  if(access?.token){try{const data=await request(`/api/groups/${access.roomId}`);accept(data);}catch{forgetSession();}}
  render();
}
init();setInterval(()=>refresh(),6000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});window.addEventListener('online',()=>refresh());window.addEventListener('offline',()=>{online=false;sync();});
