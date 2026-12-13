export const TUTORIAL_STEPS=[
  {title:'Un menú para vuestra familia',text:'Cada familia escribe lo que le apetece comer. Vamos a ver cómo se rellena un menú y cómo encontrar coincidencias con las demás.',target:'.family-pill'},
  {title:'Primero, elige el día',text:'Pulsa una fecha para ver sus menús. También puedes deslizar la ilustración a izquierda o derecha para cambiar de día.',target:'.date-tabs'},
  {title:'Desayuno, comida o cena',text:'Elige el turno que quieres rellenar. Los turnos en gris no corresponden a la estancia: por ejemplo, el 3 de enero solo hay desayuno.',target:'.meal-tabs'},
  {title:'Añade tus platos',text:'Escribe un plato por fila. Usa «Añadir plato» o pulsa Intro para añadir otro. Puedes tacharlo para descartarlo o borrarlo con ×. Prueba aquí:',target:'.dish-course',demo:'dishes'},
  {title:'Acuérdate de guardar',text:'Cuando termines, pulsa «Guardar todo» desde cualquier menú para guardar los cambios de todos los días de vuestra familia. Hasta entonces, los cambios están pendientes. Haz la prueba con el ejemplo:',target:'.save-row',demo:'save'},
  {title:'Encuentra lo que os gusta a todos',text:'Abre el menú de la esquina superior izquierda y entra en «Ver platos para votar»: cada plato aparece una vez en su apartado. Pulsa el corazón junto a un plato para apoyarlo. Abre «Alimentos del día» y toca una barra para ver sus platos.',target:'.navigation-toggle',demo:'vote'},
  {title:'Ya puedes rellenar tu menú',text:'Elige un día, añade lo que os apetece y guarda. Puedes repetir esta guía cuando quieras desde «Ver tutorial», en el menú de la esquina superior izquierda.',target:null},
];
const VERSION='hondomenu-tutorial-v1';
export const tutorialKey=context=>context?.roomId&&context?.familyId?`${VERSION}:${context.roomId}:${context.familyId}`:null;
export function tutorialIsHidden(storage,context){try{return !!tutorialKey(context)&&storage?.getItem(tutorialKey(context))==='hidden';}catch{return false;}}
export function rememberTutorial(storage,context,hidden){
  const key=tutorialKey(context);if(!key)return false;
  try{if(hidden)storage.setItem(key,'hidden');else storage.removeItem(key);return true;}catch{return false;}
}
export function newTutorialPractice(){return {items:[{id:1,text:'Ensalada de tomate',excluded:false}],nextId:2,saved:false,voted:false};}
export function editTutorialPractice(practice,action){
  const next=structuredClone(practice);
  if(action.type==='add'&&typeof action.text==='string'&&action.text.trim()){
    next.items.push({id:next.nextId++,text:action.text.trim().slice(0,200),excluded:false});next.saved=false;
  }
  if(action.type==='toggle'){
    const item=next.items.find(item=>item.id===action.id);if(item){item.excluded=!item.excluded;next.saved=false;}
  }
  if(action.type==='delete'){next.items=next.items.filter(item=>item.id!==action.id);next.saved=false;}
  if(action.type==='save')next.saved=true;
  if(action.type==='vote')next.voted=!next.voted;
  return next;
}
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function createMenuTutorial({getContext,onPreferenceError=()=>{}}){
  let storage;try{storage=window.localStorage;}catch{}
  const shown=new Set();let root=null,step=0,practice,context,hidden=false,previousFocus,previousScroll=0,layoutFrame=0;
  function isOpen(){return !!root?.open;}
  function position(){
    if(!isOpen())return;
    const selector=TUTORIAL_STEPS[step].target,target=selector?document.querySelector(selector):null;
    const ring=root.querySelector('.tutorial-focus');
    if(!target){ring.hidden=true;root.dataset.placement='center';return;}
    const rect=target.getBoundingClientRect(),width=window.innerWidth,height=window.innerHeight,pad=7;
    const left=Math.max(6,rect.left-pad),top=Math.max(6,rect.top-pad),right=Math.min(width-6,rect.right+pad),bottom=Math.min(height-6,rect.bottom+pad);
    if(right<=left||bottom<=top){ring.hidden=true;root.dataset.placement='center';return;}
    ring.hidden=false;
    for(const [name,value] of Object.entries({left,top,width:right-left,height:bottom-top}))ring.style[name]=`${value}px`;
    root.dataset.placement=(top+bottom)/2>height*.53?'top':'bottom';
  }
  function queuePosition(){cancelAnimationFrame(layoutFrame);layoutFrame=requestAnimationFrame(position);}
  function close({remember=true}={}){
    if(!root)return;
    if(remember&&!rememberTutorial(storage,context,hidden)&&hidden)onPreferenceError();
    cancelAnimationFrame(layoutFrame);window.removeEventListener('resize',queuePosition);window.removeEventListener('scroll',queuePosition,true);
    root.close();root.remove();root=null;document.body.classList.remove('tutorial-playing');
    window.scrollTo({top:previousScroll,behavior:'auto'});
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});else document.querySelector('.navigation-toggle')?.focus({preventScroll:true});
  }
  function practiceMarkup(){
    const demo=TUTORIAL_STEPS[step].demo;if(!demo)return '';
    const note='<p class="tutorial-demo-note">Ejemplo de práctica · no modifica vuestro menú</p>';
    if(demo==='dishes')return `<section class="tutorial-practice" aria-label="Prueba a rellenar un menú">${note}<ul class="tutorial-demo-list">${practice.items.map(item=>`<li class="${item.excluded?'is-excluded':''}"><button type="button" data-tutorial-action="toggle" data-id="${item.id}" aria-pressed="${item.excluded}" aria-label="${item.excluded?'Recuperar':'Tachar'} ejemplo ${esc(item.text)}">${item.excluded?'✓':'○'}</button><span>${esc(item.text)}</span><button type="button" data-tutorial-action="delete" data-id="${item.id}" aria-label="Borrar ejemplo ${esc(item.text)}">×</button></li>`).join('')}</ul><label class="tutorial-example-label" for="tutorial-dish">Escribe otro plato</label><div class="tutorial-add"><input id="tutorial-dish" type="text" maxlength="200" placeholder="Por ejemplo, croquetas" autocomplete="off"><button type="button" class="btn" data-tutorial-action="add">Añadir plato</button></div><p class="tutorial-demo-status" role="status">${practice.items.length?'Puedes tachar o borrar cualquiera de estos ejemplos.':'Añade un plato para practicar.'}</p></section>`;
    if(demo==='save')return `<section class="tutorial-practice" aria-label="Prueba a guardar">${note}<p class="tutorial-demo-summary">${practice.items.filter(item=>!item.excluded).map(item=>esc(item.text)).join(' · ')||'Tu menú de ejemplo'}</p><div class="tutorial-save"><span class="tutorial-example-state ${practice.saved?'is-saved':''}">${practice.saved?'Guardado':'Sin guardar'}</span><button type="button" class="btn" data-tutorial-action="save">Guardar ejemplo</button></div><p class="tutorial-demo-status" role="status">${practice.saved?'Ejemplo guardado. Vuestro menú real sigue igual.':'Este botón solo guarda el ejemplo de la guía.'}</p></section>`;
    return `<section class="tutorial-practice" aria-label="Prueba a apoyar un plato">${note}<p class="tutorial-demo-summary">Ensalada de tomate</p><div class="tutorial-save"><button type="button" class="vote-btn ${practice.voted?'voted':''}" data-tutorial-action="vote" aria-pressed="${practice.voted}" aria-label="${practice.voted?'Retirar apoyo al ejemplo':'Apoyar el ejemplo'}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg><span>${practice.voted?3:2}</span></button></div><p class="tutorial-demo-status" role="status">${practice.voted?'Puedes volver a pulsar para retirar tu apoyo al ejemplo.':'Prueba a apoyar el plato para ver cómo cambia el contador.'}</p></section>`;
  }
  function updatePractice(){
    const region=root.querySelector('.tutorial-demo');region.innerHTML=practiceMarkup();queuePosition();
  }
  function renderStep(){
    const item=TUTORIAL_STEPS[step],last=step===TUTORIAL_STEPS.length-1;
    root.querySelector('.tutorial-card').innerHTML=`<div class="tutorial-head"><p class="tutorial-counter">Guía de HondoMenú · ${step+1} de ${TUTORIAL_STEPS.length}</p><button class="tutorial-close" type="button" data-tutorial-action="close" aria-label="Cerrar tutorial">×</button></div><div class="tutorial-copy"><h2 id="tutorial-title" tabindex="-1">${item.title}</h2><p id="tutorial-description">${item.text}</p><div class="tutorial-demo">${practiceMarkup()}</div></div><label class="tutorial-hide"><input type="checkbox" data-tutorial-preference ${hidden?'checked':''}><span>No volver a mostrar este tutorial</span></label><div class="tutorial-actions"><button type="button" class="btn secondary" data-tutorial-action="previous" ${step===0?'disabled':''}>Anterior</button><button type="button" class="btn" data-tutorial-action="next">${last?'Empezar mi menú':step===0?'Empezar la guía':'Siguiente'}</button></div>`;
    const target=item.target?document.querySelector(item.target):null;
    if(target){const rect=target.getBoundingClientRect();window.scrollTo({top:Math.max(0,window.scrollY+rect.top-24),behavior:'auto'});}
    position();root.querySelector('#tutorial-title').focus({preventScroll:true});
  }
  function start({automatic=false}={}){
    const next=getContext(),key=tutorialKey(next);if(!key||isOpen())return false;
    if(automatic&&(shown.has(key)||tutorialIsHidden(storage,next)))return false;
    shown.add(key);context={...next};hidden=tutorialIsHidden(storage,context);step=0;practice=newTutorialPractice();
    previousFocus=document.activeElement;previousScroll=window.scrollY;
    root=document.createElement('dialog');root.className='tutorial-dialog';root.setAttribute('aria-labelledby','tutorial-title');root.setAttribute('aria-describedby','tutorial-description');
    root.innerHTML='<div class="tutorial-focus" aria-hidden="true"></div><section class="tutorial-card"></section>';
    root.addEventListener('cancel',event=>{event.preventDefault();close();});
    root.addEventListener('change',event=>{if(event.target.matches('[data-tutorial-preference]'))hidden=event.target.checked;});
    root.addEventListener('click',event=>{
      const button=event.target.closest('[data-tutorial-action]');if(!button||button.disabled)return;
      const action=button.dataset.tutorialAction;
      if(action==='close'){close();return;}
      if(action==='previous'){step--;renderStep();return;}
      if(action==='next'){if(step===TUTORIAL_STEPS.length-1)close();else{step++;renderStep();}return;}
      if(action==='add'){
        const input=root.querySelector('#tutorial-dish');if(!input.value.trim()){input.focus();return;}
        practice=editTutorialPractice(practice,{type:'add',text:input.value});updatePractice();root.querySelector('#tutorial-dish').focus();return;
      }
      practice=editTutorialPractice(practice,{type:action,id:Number(button.dataset.id)});updatePractice();
      root.querySelector(`[data-tutorial-action="${action}"]`)?.focus({preventScroll:true});
    });
    root.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.id==='tutorial-dish'){event.preventDefault();root.querySelector('[data-tutorial-action="add"]').click();}});
    document.body.append(root);document.body.classList.add('tutorial-playing');root.showModal();renderStep();
    window.addEventListener('resize',queuePosition);window.addEventListener('scroll',queuePosition,true);return true;
  }
  return {start,close,isOpen};
}
