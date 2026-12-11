// A small cut-paper Christmas story. The menu remains independent of its timeline.
export const ARRIVAL_FAMILIES = [
  {color:'pistacho',paint:'#b8ca7c',shape:'hatchback',park:[150,670],at:2000,people:[['adult',null,'#6a7d68'],['adult',null,'#b67b74'],['boy',13,'#7596a8'],['girl',13,'#b28bba']]},
  {color:'gris',paint:'#a7adb5',shape:'compact',park:[630,670],at:5100,people:[['adult',null,'#8e708e'],['adult',null,'#b49572'],['girl',9,'#b87c8e'],['girl',12,'#8eaaa5']]},
  {color:'blanco',paint:'#eee9de',shape:'estate',park:[155,850],at:8200,people:[['adult',null,'#967866'],['adult',null,'#7e94a6'],['girl',13,'#b89b60']]},
  {color:'gris oscuro',paint:'#555d68',shape:'suv',park:[630,850],at:11300,people:[['adult',null,'#a9917e'],['adult',null,'#9b7894'],['boy',14,'#738eaf'],['boy',19,'#7c9278']],dog:true},
];
const DURATION=22100,SEEN='hondomenu-llegada-navidad-v1';
let activeIntro=null;

function person(kind,age,coat,index){
  const adult=kind==='adult'||age>=18,height=adult?103:age<=9?74:88;
  const hair=(kind==='girl'||kind==='adult'&&index===1)?'<path d="M-14-89Q-22-70-17-63L-10-71M12-89Q23-75 18-61L10-72" fill="#372e32"/>':'';
  return `<g class="arrival-person" data-kind="${kind}" data-age="${age??''}"><g transform="scale(${height/103})"><ellipse cy="2" rx="17" ry="4" fill="#111c2c" opacity=".28"/><g class="arrival-leg left"><path d="M-6-30-8-3-15 0"/></g><g class="arrival-leg right"><path d="M6-30 9-3 16 0"/></g><path d="M-10-71-17-30Q0-25 16-31L10-71Z" fill="${coat}"/><path d="M-4-70 2-34M-11-62 11-61M-13-52 13-51" fill="none" stroke="#e9ddc9" stroke-width="2" opacity=".45"/><path class="arrival-arm" d="M-12-66-22-42M12-66 23-45" fill="none"/><path d="M-3-76-3-69 4-68 4-76" fill="#d5b9a0"/>${hair}<ellipse cy="-86" rx="12" ry="17" fill="#e6ccb2"/><path d="M-12-90Q-9-112 12-96L13-86Q6-94-1-93L-6-83Z" fill="${index%2?'#665047':'#39333a'}"/><ellipse cx="-4" cy="-86" rx="2.8" ry="4.2" fill="#f8edda" stroke-width="1"/><ellipse cx="5" cy="-85" rx="2.8" ry="4.2" fill="#f8edda" stroke-width="1"/><path d="M-4-85v2M5-84v2M-2-77q4 3 7-1" fill="none" stroke-width="1.3"/>${age<=14?`<path d="M-12-98Q0-110 12-97L12-92-12-93Z" fill="${coat}"/><circle cy="-106" r="4" fill="#e4d7c8"/>`:''}<path d="M-12-71Q-3-65 12-72L10-66-1-65-5-51-10-53-7-67Z" fill="${index%2?'#beaf84':'#a44f59'}" stroke-width="1.5"/></g></g>`;
}
function dog(){return '<g class="arrival-dog" data-kind="podenco"><ellipse cx="-3" cy="2" rx="27" ry="4" fill="#111c2c" opacity=".25"/><path d="M-22-20Q-34-36-38-31M-17-20-20 0M-8-20-5 0M14-20 12 0M21-22 26-2" fill="none"/><path d="M-22-27Q-3-38 20-30L27-40 39-39 47-31 34-27 24-18Q0-12-22-20Z" fill="#b9784a"/><path d="M26-39 24-65Q35-66 34-41M35-39 39-62Q47-60 42-36" fill="#c68c5e"/><path d="M-6-30 3-32 8-20-2-17Z" fill="#ead4bb" stroke="none"/><circle cx="36" cy="-35" r="2" fill="#f7ead5" stroke-width="1"/><circle cx="46" cy="-31" r="2" fill="#202535"/><path d="M25-35 22-24" stroke="#9b3d4c" stroke-width="3"/></g>';}
function car(family,index){
  const roof=[['M18 51 49 12Q58 7 110 12L152 47','M54 19 39 47 94 46 92 18ZM100 19 104 46 139 46 113 20Z'],['M13 46 35 9 132 7 168 47','M40 17 26 44 91 44 91 16ZM99 16 99 44 155 44 129 16Z'],['M10 48 32 17 139 17 173 49','M37 24 23 46 87 46 87 23ZM95 23 95 46 157 46 136 24Z'],['M16 45 38 1 133 1 167 43','M44 10 30 42 91 42 91 10ZM100 10 100 42 154 42 130 10Z']][index];
  return `<g class="arrival-vehicle" data-car="${family.color}" data-shape="${family.shape}"><g class="arrival-car"><ellipse cx="97" cy="96" rx="106" ry="12" fill="#101b2c" opacity=".45"/><path d="${roof[0]}" fill="${family.paint}"/><path d="${roof[1]}" fill="#293b50"/><path d="M4 48Q94 39 174 47L195 58 200 79 183 89 8 88-4 74-1 57Z" fill="${family.paint}"/><path d="M6 57Q87 50 185 58M95 48 95 80M155 51 163 79" fill="none" stroke-width="2" opacity=".7"/><path class="arrival-car-door" d="M43 49 87 49 87 81 36 81Z" fill="${family.paint}" stroke-width="2"/><path d="M70 57h9" stroke="#27303b" stroke-width="3"/><path d="M-1 69h13M184 65h12" stroke="#f2d89e" stroke-width="6"/><path d="M-2 82h20M177 83h21" stroke="#323845" stroke-width="5"/>${[36,157].map(x=>`<g class="arrival-wheel"><circle cx="${x}" cy="84" r="19" fill="#252a35"/><circle cx="${x}" cy="84" r="10" fill="#9699a1"/><path d="M${x-7} 84h14M${x} 77v14" stroke="#4a505b" stroke-width="2"/></g>`).join('')}<path d="M13 59h12M173 58h9" stroke="#fff" stroke-width="2" opacity=".5"/></g></g>`;
}
// Matches the illustrated lodge; kept separate so the house can come to life.
function houseLights(){
  const windows=[[96,503,32,55],[189,505,36,64],[239,500,58,70],[307,509,34,60],[673,504,33,61],[714,499,47,67],[773,510,21,55],[818,502,19,55],[203,375,45,38],[265,375,42,38],[368,380,27,44],[462,344,32,55],[508,335,43,57],[567,346,32,53],[657,382,24,44],[719,384,28,37],[758,387,27,35],[369,291,22,25],[692,299,19,19]];
  return `<g class="arrival-window-lights">${windows.map(([x,y,w,h])=>`<g class="arrival-light"><path d="M${x} ${y+6}Q${x+w/2} ${y-7} ${x+w} ${y+6}V${y+h}H${x}Z" fill="#ffd18b" stroke="#554249" stroke-width="2"/><path d="M${x+w/2} ${y}V${y+h}M${x} ${y+h*.45}H${x+w}" fill="none" stroke="#69514c" stroke-width="3"/></g>`).join('')}</g>
  <g class="arrival-door-glow"><path d="M479 595 561 595 613 685 423 685Z" fill="url(#arrival-door-light)"/><path d="M481 593V517Q520 483 560 517V593Z" fill="#f7bf76" opacity=".55"/></g>
  <g transform="translate(737 546)"><g class="arrival-fire"><path d="M-15 17Q-24 0-10-10L-6-25Q9-11 7-2L14-9Q29 15 9 21Z" fill="#ed9251"/><path d="M-5 18Q-11 8-2-4Q7 3 9 14Z" fill="#ffdf92"/></g></g>
  <g class="arrival-smoke" fill="#d7d4d0">${[0,1,2,3,4].map(i=>`<path class="arrival-smoke-wisp" data-wisp="${i}" d="M730 179Q711 162 732 147T731 117Q709 102 732 83Q765 104 748 126T755 160Q762 181 738 185Z"/>`).join('')}</g>`;
}
function artwork(){return `<svg class="arrival-scene" viewBox="0 0 1000 1000" aria-hidden="true" focusable="false"><defs><linearGradient id="arrival-door-light" x2="0" y2="1"><stop stop-color="#f9c77a" stop-opacity=".6"/><stop offset="1" stop-color="#f9c77a" stop-opacity="0"/></linearGradient><filter id="arrival-soft-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs><g class="arrival-camera"><image href="./llegada-casa.webp" width="1000" height="1000"/>${houseLights()}<g class="arrival-cast" stroke="#26303e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${ARRIVAL_FAMILIES.map(car).join('')}${ARRIVAL_FAMILIES.map((f,i)=>`<g data-family="${i}">${f.people.map((p,j)=>person(...p,j)).join('')}${f.dog?dog():''}</g>`).join('')}</g></g></svg>`;}

export function playArrivalIntro({replay=false}={}){
  if(activeIntro)return activeIntro;
  try{if(!replay&&sessionStorage.getItem(SEEN))return Promise.resolve();}catch{}
  activeIntro=new Promise(resolve=>{
    const app=document.querySelector('#app'),previousFocus=document.activeElement,root=document.createElement('section');
    root.className='arrival-intro';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','arrival-title');root.setAttribute('aria-describedby','arrival-description');
    root.innerHTML=`<div class="arrival-top"><p class="arrival-eyebrow">Navidad en la sierra</p><button class="arrival-skip" type="button">Saltar</button></div><div class="arrival-story"><h1 id="arrival-title">Todos los caminos<br>nos traen a casa.</h1><p id="arrival-description" class="arrival-sr">Una casa rural de Navidad en la sierra de Madrid. Llegan cuatro coches: pistacho, gris, blanco y gris oscuro. Se reúnen quince familiares y un podenco. Al entrar, se encienden las luces y la chimenea.</p><div class="arrival-stage">${artwork()}</div></div><div class="arrival-bottom"><p class="arrival-caption" role="status" aria-live="polite">Una casa. Cuatro familias. Nuestra Navidad.</p><div class="arrival-progress" aria-hidden="true"><span></span></div><button class="arrival-enter" type="button">Entrar en HondoMenú</button></div>`;
    document.body.append(root);app.inert=true;document.body.classList.add('arrival-playing');
    const skip=root.querySelector('.arrival-skip'),enter=root.querySelector('.arrival-enter'),caption=root.querySelector('.arrival-caption'),animations=[],timers=[];
    let finished=false,started=false;
    const later=(fn,ms)=>{const id=setTimeout(fn,ms);timers.push(id);};
    function finish(){
      if(finished)return;finished=true;
      timers.forEach(clearTimeout);animations.forEach(a=>{try{a.cancel();}catch{}});document.removeEventListener('keydown',onKey);
      try{sessionStorage.setItem(SEEN,'1');}catch{}
      app.inert=false;document.body.classList.remove('arrival-playing');root.remove();
      if(previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus();else (app.querySelector('input,button')||app).focus({preventScroll:true});
      activeIntro=null;resolve();
    }
    function onKey(event){
      if(event.key==='Escape'){event.preventDefault();finish();}
      if(event.key==='Tab'){const first=skip,last=enter;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
    }
    document.addEventListener('keydown',onKey);skip.addEventListener('click',finish);enter.addEventListener('click',finish);skip.focus({preventScroll:true});
    const run=(node,frames,options)=>{if(!node)return;const animation=node.animate(frames,{fill:'both',...options});animations.push(animation);return animation;};
    const say=(text,at)=>later(()=>{caption.textContent=text;},at);
    function start(){
      if(started||finished)return;started=true;root.classList.add('is-ready');
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches||typeof root.animate!=='function';
      if(reduced){root.classList.add('is-still');caption.textContent='Quince en casa. Ya estamos todos.';return;}
      run(root.querySelector('.arrival-camera'),[{transform:'scale(.96)'},{transform:'scale(1.055)'}],{duration:6200,easing:'cubic-bezier(.2,.6,.35,1)'});
      run(root.querySelector('.arrival-progress span'),[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:DURATION,easing:'linear'});
      ARRIVAL_FAMILIES.forEach((family,i)=>{
        const [x,y]=family.park,car=root.querySelector(`[data-car="${family.color}"]`),arrival=family.at+1850;
        run(car,[{transform:`translate(-300px,950px) rotate(-8deg)`,opacity:0},{transform:`translate(-240px,930px) rotate(-8deg)`,opacity:1,offset:.12},{transform:`translate(${x-45}px,${y+28}px) rotate(-4deg)`,opacity:1,offset:.83},{transform:`translate(${x}px,${y}px) rotate(0)`,opacity:1}],{delay:family.at,duration:1850,easing:'ease-in-out'});
        run(car.querySelector('.arrival-car'),[{transform:'translateY(0)'},{transform:'translateY(-3px)'},{transform:'translateY(0)'}],{delay:family.at,duration:260,iterations:7});
        run(car.querySelector('.arrival-car-door'),[{transform:'scaleX(1)'},{transform:'scaleX(.25)'},{transform:'scaleX(.25)'},{transform:'scaleX(1)'}],{delay:arrival,duration:1800,easing:'ease-in-out'});
        const cast=root.querySelector(`[data-family="${i}"]`);
        [...cast.children].forEach((character,j)=>{
          const isDog=character.classList.contains('arrival-dog'),walkAt=arrival+150+j*180,sx=x+28+j*36,sy=y+113;
          run(character,[{opacity:0,transform:`translate(${sx}px,${sy-8}px) scale(.8)`},{opacity:1,transform:`translate(${sx}px,${sy}px) scale(1)`,offset:.12},{opacity:1,transform:'translate(520px,633px) scale(.66)',offset:.88},{opacity:0,transform:'translate(520px,591px) scale(.5)'}],{delay:walkAt,duration:3600,easing:'ease-in-out'});
          if(!isDog)character.querySelectorAll('.arrival-leg').forEach((leg,l)=>run(leg,[{transform:`rotate(${l?12:-12}deg)`},{transform:`rotate(${l?-12:12}deg)`},{transform:`rotate(${l?12:-12}deg)`}],{delay:walkAt,duration:440,iterations:9}));
        });
      });
      root.querySelectorAll('.arrival-light').forEach((light,i)=>run(light,[{opacity:0},{opacity:.83}],{delay:6500+i*440,duration:1100,easing:'ease-out'}));
      run(root.querySelector('.arrival-door-glow'),[{opacity:0},{opacity:.8}],{delay:6300,duration:1000});
      run(root.querySelector('.arrival-fire'),[{opacity:0},{opacity:1}],{delay:16800,duration:900});
      run(root.querySelector('.arrival-fire'),[{transform:'scale(1) skewX(-4deg)'},{transform:'scale(.95,1.08) skewX(4deg)'},{transform:'scale(1) skewX(-4deg)'}],{delay:16800,duration:800,iterations:Infinity});
      root.querySelectorAll('.arrival-smoke-wisp').forEach((wisp,i)=>run(wisp,[{opacity:0,transform:'translate(0,0) scale(.7)'},{opacity:.34,offset:.2},{opacity:0,transform:'translate(-35px,-135px) scale(1.5)'}],{delay:17300+i*650,duration:3900,iterations:Infinity,easing:'ease-out'}));
      say('El pistacho: una pareja, un chico y una chica de 13.',2200);
      say('El gris: una pareja y dos niñas de 9 y 12.',5350);
      say('El blanco: una pareja y una chica de 13.',8500);
      say('El gris oscuro: una pareja, dos chicos de 14 y 19… y el podenco.',11600);
      say('Encendemos la chimenea. Ya estamos todos.',18100);
      later(finish,DURATION);
    }
    // Load the scene before starting the clock; skip and enter work during loading.
    const image=new Image();image.onload=start;image.onerror=finish;image.src=new URL('./llegada-casa.webp',import.meta.url).href;
    later(start,6000);
  });
  return activeIntro;
}
