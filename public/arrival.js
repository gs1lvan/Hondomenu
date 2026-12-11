// A small cut-paper Christmas story. The menu remains independent of its timeline.
export const ARRIVAL_FAMILIES = [
  {color:'pistacho',paint:'#b8ca7c',shape:'c3-picasso',model:'Citroën C3 Picasso',park:[150,670],at:2000,people:[['adult',null,'#6a7d68'],['adult',null,'#b67b74'],['boy',13,'#7596a8'],['girl',13,'#b28bba']]},
  {color:'gris',paint:'#a7adb5',shape:'kangoo',model:'Renault Kangoo',park:[630,670],at:5100,people:[['adult',null,'#8e708e'],['adult',null,'#b49572'],['girl',9,'#b87c8e'],['girl',12,'#8eaaa5']]},
  {color:'blanco',paint:'#eee9de',shape:'golf',model:'Volkswagen Golf',park:[155,815],at:8200,people:[['adult',null,'#967866'],['adult',null,'#7e94a6'],['girl',13,'#b89b60']]},
  {color:'gris oscuro',paint:'#555d68',shape:'xsara-picasso',model:'Citroën Xsara Picasso',park:[630,815],at:11300,people:[['adult',null,'#a9917e'],['adult',null,'#9b7894'],['boy',14,'#738eaf'],['boy',19,'#7c9278']],dog:true},
];
const SEEN='hondomenu-llegada-navidad-v1';
let activeIntro=null;

// Feet travel outside the parked cars and then follow the shared stone path.
function roundedRoute(points){
  let d=`M${points[0].join(' ')}`;
  for(let i=1;i<points.length-1;i++){
    const [a,b,c]=[points[i-1],points[i],points[i+1]],ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]);
    const radius=Math.min(11,ab/3,bc/3),before=b.map((v,k)=>v-(v-a[k])*radius/ab),after=b.map((v,k)=>v+(c[k]-v)*radius/bc);
    d+=`L${before.join(' ')}Q${b.join(' ')} ${after.join(' ')}`;
  }
  return d+`L${points.at(-1).join(' ')}`;
}
export function buildArrivalRoute(family,index){
  const [x,y]=family.park,isDog=index>=family.people.length,front=!isDog&&family.people[index][0]==='adult',threeDoor=family.shape==='golf';
  const exit=isDog?'boot':front||threeDoor?'front':'rear',seat=front?133:73,doorX=exit==='front'?133:73;
  const points=isDog?[[x+7,y+65],[x-24,y+82],[x-46,y+116]]:[[x+seat,y+65],[x+doorX,y+87],[x+doorX+4,y+123]];
  if(x<500){points.push([x+231,y+128],[x+246,y+108],[x+246,y+22],[462,y+15],[510,y+7]);}
  else{if(!isDog)points.push([x-43,y+128]);points.push([x-55,y+108],[x-55,y+22],[554,y+15],[532,y+7]);}
  const joinY=points.at(-1)[1];
  points.push(...[[513,800],[505,755],[511,710],[519,665],[520,626]].filter(([,py])=>py<joinY),[520,593],[520,584]);
  const distance=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
  const delay=family.at+1850+(isDog?2400:front?700+index*400:1500+(index-2)*400);
  return {exit,isDog,points,path:roundedRoute(points),delay,duration:Math.round(Math.max(6400,distance*12))};
}
const ARRIVAL_PLANS=ARRIVAL_FAMILIES.map(f=>Array.from({length:f.people.length+(f.dog?1:0)},(_,i)=>buildArrivalRoute(f,i)));
const EVERYONE_INSIDE=Math.max(...ARRIVAL_PLANS.flat().map(p=>p.delay+p.duration));
export const ARRIVAL_DURATION=EVERYONE_INSIDE+4500;
function pivotMatrix(a,b,c,d,x,y){return `matrix(${a},${b},${c},${d},${x-a*x-c*y},${y-b*x-d*y})`;}
function footpath(){
  return `<g class="arrival-footpath" stroke-linecap="round" stroke-linejoin="round"><path d="M501 610C508 665 484 715 480 770S499 895 469 1000L570 1000C584 900 542 836 552 770S545 665 540 610Z" fill="#b7aea0" fill-opacity=".24" stroke="#5d6267" stroke-opacity=".45" stroke-width="2"/>
  ${[670,815].flatMap(y=>[
    `<path d="M390 ${y+128}Q380 ${y+70} 405 ${y+24}Q438 ${y+3} 515 ${y+9}"/>`,
    `<path d="M581 ${y+128}Q567 ${y+68} 577 ${y+24}L532 ${y+9}"/>`
  ]).map(d=>`<g fill="none" stroke="#9b9c96" stroke-opacity=".25" stroke-width="19">${d}</g>`).join('')}
  ${Array.from({length:15},(_,i)=>{const y=626+i*25,cx=520+Math.sin(i*.65)*8,w=14+i*.7;return `<path d="M${cx-w} ${y}l${w+3} -3 ${w-1} 4 -2 12 -${w+1} 2 -${w-2} -4Z" fill="${i%2?'#b8b2a7':'#9da09b'}" fill-opacity=".55" stroke="#646b6c" stroke-opacity=".55" stroke-width="1.3"/>`;}).join('')}</g>`;
}

function person(kind,age,coat,index){
  const adult=kind==='adult'||age>=18,height=adult?103:age<=9?74:88;
  const hair=(kind==='girl'||kind==='adult'&&index===1)?'<path d="M-14-89Q-22-70-17-63L-10-71M12-89Q23-75 18-61L10-72" fill="#372e32"/>':'';
  return `<g class="arrival-person" data-kind="${kind}" data-age="${age??''}"><g class="arrival-person-body" transform="scale(${height/103})"><ellipse cy="2" rx="17" ry="4" fill="#111c2c" opacity=".28"/><g class="arrival-leg left"><path d="M-6-30-8-3-15 0"/></g><g class="arrival-leg right"><path d="M6-30 9-3 16 0"/></g><path d="M-10-71-17-30Q0-25 16-31L10-71Z" fill="${coat}"/><path d="M-4-70 2-34M-11-62 11-61M-13-52 13-51" fill="none" stroke="#e9ddc9" stroke-width="2" opacity=".45"/><path class="arrival-arm" d="M-12-66-22-42M12-66 23-45" fill="none"/><path d="M-3-76-3-69 4-68 4-76" fill="#d5b9a0"/>${hair}<ellipse cy="-86" rx="12" ry="17" fill="#e6ccb2"/><path d="M-12-90Q-9-112 12-96L13-86Q6-94-1-93L-6-83Z" fill="${index%2?'#665047':'#39333a'}"/><ellipse cx="-4" cy="-86" rx="2.8" ry="4.2" fill="#f8edda" stroke-width="1"/><ellipse cx="5" cy="-85" rx="2.8" ry="4.2" fill="#f8edda" stroke-width="1"/><path d="M-4-85v2M5-84v2M-2-77q4 3 7-1" fill="none" stroke-width="1.3"/>${age!==null&&age<=14?`<path d="M-12-98Q0-110 12-97L12-92-12-93Z" fill="${coat}"/><circle cy="-106" r="4" fill="#e4d7c8"/>`:''}<path d="M-12-71Q-3-65 12-72L10-66-1-65-5-51-10-53-7-67Z" fill="${index%2?'#beaf84':'#a44f59'}" stroke-width="1.5"/></g></g>`;
}
function dog(){return `<g class="arrival-dog" data-kind="podenco"><g class="arrival-dog-body"><ellipse cx="-3" cy="2" rx="27" ry="4" fill="#111c2c" opacity=".25"/><path class="arrival-dog-tail" d="M-22-20Q-34-36-38-31" fill="none"/>${[-17,-8,14,21].map((x,i)=>`<g class="arrival-dog-leg"><path d="M${x} -21 ${x+(i%2?4:-3)} 0" fill="none"/></g>`).join('')}<path d="M-22-27Q-3-38 20-30L27-40 39-39 47-31 34-27 24-18Q0-12-22-20Z" fill="#b9784a"/><path d="M26-39 24-65Q35-66 34-41M35-39 39-62Q47-60 42-36" fill="#c68c5e"/><path d="M-6-30 3-32 8-20-2-17Z" fill="#ead4bb" stroke="none"/><circle cx="36" cy="-35" r="2" fill="#f7ead5" stroke-width="1"/><circle cx="46" cy="-31" r="2" fill="#202535"/><path d="M25-35 22-24" stroke="#9b3d4c" stroke-width="3"/></g></g>`;}
// Distinct silhouettes follow the four family car reference photos.
const CAR_DRAWINGS={
  'c3-picasso':{
    body:'M5 77 7 28Q8 9 27 5L122 4Q139 7 151 25L170 46 191 50Q203 54 204 72L201 87 9 88Z',
    windows:'M17 17 36 14 35 46 15 47ZM44 13 96 12 99 45 43 46ZM105 13 119 13Q133 16 145 32L155 44 107 44Z',
    door:'M104 47 157 47 165 80 103 80Z',
    details:'<path d="M22 4 25-4Q78-10 123-4L129 4M34-3V4M113-4V3" fill="none" stroke="#b6c0c2" stroke-width="4"/><path d="M12 69 84 68 84 77 12 77M173 64 202 63 202 82 177 82Z" fill="#333c40"/><path d="M17 53 34 52 34 59 17 59Z" fill="#ac5460"/><path d="M178 50 196 54 199 62 180 61Z" fill="#f2dfb6"/><path d="M111 55h9M57 55h9M40 48V82" fill="none" stroke-width="2.5"/><path d="M180 72h20M181 76h19M181 80h17" stroke="#969c98" stroke-width="1.5"/><path d="M185 66 190 63 196 66M185 70 190 67 196 70" fill="none" stroke="#d7dfdc" stroke-width="1.5"/><path d="M157 39 166 37 170 43 160 46Z" fill="#b8ca7c"/><path d="M44 20 48 40M110 19 118 36" stroke="#acbfca" stroke-width="2" opacity=".4"/>',
    wheels:[36,164],radius:18,
  },
  kangoo:{
    body:'M4 83 5 19Q5 6 19 4L130 3Q142 4 151 19L169 45 191 49Q201 53 203 67L204 84 189 89 9 89Z',
    windows:'M15 15 48 14 48 44 14 45ZM57 14 101 13 103 44 57 44ZM111 13 127 13Q137 16 145 29L155 44 113 44Z',
    door:'M109 47 160 47 167 81 110 81Z',
    details:'<path d="M18 3 21-4 126-6 133 2M29-3V2M117-4V2" fill="none" stroke="#adb6bb" stroke-width="4"/><path d="M53 48 104 48 104 81 54 81ZM52 50V82" fill="none" stroke-width="2"/><path d="M13 57h35M61 54h39M60 67h91" fill="none" stroke="#323c43" stroke-width="4"/><path d="M79 54h8M120 54h8" stroke="#cfd3d1" stroke-width="2.5"/><path d="M174 63 202 61 203 82 178 82Z" fill="#30383f"/><path d="M174 48 193 53 196 61 177 61Z" fill="#f2e3bf"/><path d="M12 20 9 49" stroke="#ad555c" stroke-width="4"/><path d="M190 64 194 68 190 73 186 68Z" fill="none" stroke="#d1d6d6" stroke-width="1.7"/><path d="M182 77h17M13 82h170" stroke="#717c82" stroke-width="3"/><path d="M157 36 167 36 172 42 160 44Z" fill="#535e68"/><path d="M62 18 67 39M116 19 123 37" stroke="#a8bac4" stroke-width="2" opacity=".4"/>',
    wheels:[36,164],radius:18,
  },
  golf:{
    body:'M3 77 7 55 29 32Q39 23 54 22L118 21Q134 23 146 37L162 51 187 55Q199 58 202 70L202 85 187 90 12 90 2 84Z',
    windows:'M35 36 50 30 78 29 77 50 21 51ZM86 29 117 29Q128 31 139 42L146 50 85 50Z',
    door:'M84 54 149 54 154 81 83 81Z',
    details:'<path d="M11 70 75 69M98 68 174 68M12 84h177" stroke="#b8c2c8" stroke-width="2" fill="none"/><path d="M10 55 21 55 19 63 8 64Z" fill="#a9505a"/><path d="M174 56 194 60 196 66 176 65Z" fill="#f3e8cd"/><path d="M177 68h24v8h-24ZM179 82h22v4h-22Z" fill="#2a343e"/><path d="M122 59h9M82 53 80 81" stroke="#67737d" stroke-width="2.5" fill="none"/><path d="M146 46 156 43 162 48 151 51Z" fill="#e4e6df"/><circle cx="190" cy="72" r="4" fill="#77838c" stroke="#ced5d5" stroke-width="1"/><path d="m187 70 3 5 3-5M188 71l2 3 2-3" fill="none" stroke="#e1e6e2" stroke-width=".7"/><path d="M39 36 43 45M93 33 101 45" stroke="#a8bdca" stroke-width="2" opacity=".4"/>',
    wheels:[36,164],radius:17,
  },
  'xsara-picasso':{
    body:'M3 77Q2 54 17 31Q35 8 75 5Q111 1 136 21L165 49 186 53Q200 58 202 72L201 85 188 90 12 90 2 84Z',
    windows:'M20 35Q27 21 47 16L55 47 13 49ZM56 14Q80 8 99 14L101 47 63 47ZM107 16Q122 20 133 30L148 47 109 47Z',
    door:'M106 51 153 51 162 82 107 82Z',
    details:'<path d="M56 50 104 50 103 82 57 82Z" fill="none" stroke-width="2"/><path d="M15 67Q88 62 171 68" fill="none" stroke="#303943" stroke-width="5"/><path d="M18 75Q86 78 170 76" fill="none" stroke="#7c8790" stroke-width="1.5"/><path d="M78 56h9M116 56h9" stroke="#a0a9ad" stroke-width="2.5"/><path d="M12 39 9 59" stroke="#9c4a58" stroke-width="4"/><path d="M172 52Q188 53 195 63L174 63Z" fill="#dfdbc2"/><path d="M178 69 201 69 200 82 179 82Z" fill="#29343d"/><path d="M183 65 188 62 194 65M183 69 188 66 194 69" fill="none" stroke="#c1cbd0" stroke-width="1.5"/><path d="M152 42 161 39 167 45 155 48Z" fill="#596573"/><path d="M64 18 70 42M113 23 123 41" stroke="#99adb9" stroke-width="2" opacity=".4"/>',
    wheels:[36,164],radius:17,
  },
};
const CAR_ACCESS={
  'c3-picasso':{front:{panel:'M105 13 119 13Q133 16 145 32L155 44 159 80 104 80Z',glass:'M111 19 119 19Q132 23 146 40L111 40Z',hinge:[157,44],handle:[116,55]},rear:{panel:'M44 13 96 12 99 80 43 80Z',glass:'M49 19 90 18 93 41 49 42Z',hinge:[99,45],handle:[57,55]}},
  kangoo:{front:{panel:'M111 13 127 13Q137 16 145 29L155 44 161 81 110 81Z',glass:'M117 19 126 19 146 40 117 40Z',hinge:[158,44],handle:[124,54]},rear:{panel:'M57 14 101 13 104 81 54 81Z',glass:'M62 19 96 19 98 40 62 40Z',hinge:[103,45],handle:[82,54]},sliding:true},
  golf:{front:{panel:'M86 29 117 29Q128 31 139 42L146 50 150 81 83 81Z',glass:'M92 34 116 34 136 46 92 46Z',hinge:[148,51],handle:[126,59]}},
  'xsara-picasso':{front:{panel:'M107 16Q122 20 133 30L148 47 155 82 107 82Z',glass:'M113 23Q126 28 139 43L114 43Z',hinge:[153,49],handle:[120,56]},rear:{panel:'M56 14Q80 8 99 14L103 82 57 82Z',glass:'M63 20Q80 15 94 20L96 43 67 43Z',hinge:[104,49],handle:[82,56]},boot:{panel:'M19 30Q6 48 4 76L14 79Q17 56 26 33Z',glass:'M18 37 10 57 15 60 22 39Z',hinge:[20,31]}},
};
function carDoors(family){
  const access=CAR_ACCESS[family.shape];
  return ['front','rear','boot'].filter(key=>access[key]).map(key=>{
    const door=access[key];
    return `<g class="arrival-car-door" data-door="${key}"><path class="arrival-door-opening" d="${door.panel}" fill="#18212e" stroke-width="2"/><g class="arrival-door-leaf"><path d="${door.panel}" fill="${family.paint}" stroke-width="2"/><path d="${door.glass}" fill="#293b50" stroke-width="1.7"/>${door.handle?`<path d="M${door.handle[0]-4} ${door.handle[1]}h8" stroke="#d7d9d2" stroke-width="2"/>`:''}<path d="${door.glass}" fill="none" stroke="#a4b8bf" stroke-width=".7" opacity=".45"/></g></g>`;
  }).join('');
}
function houseDoor(){return `<g class="arrival-house-entrance"><path d="M479 594V516Q520 482 562 516V594Z" fill="#241f25"/><g class="arrival-house-interior"><path d="M481 593V517Q520 486 560 517V593Z" fill="#e6ad64"/><path d="M489 583V540H548V583M488 579H552" fill="none" stroke="#9f704d" stroke-width="3"/><ellipse cx="522" cy="587" rx="25" ry="5" fill="#f5d399"/></g><g class="arrival-house-door-leaf"><path d="M481 593V517Q520 486 560 517V593Z" fill="#77523d" stroke="#392f31" stroke-width="2"/><path d="M491 509V592M503 503V592M515 500V592M527 500V592M539 504V592M551 510V592" stroke="#45362d" stroke-width="1.6"/><path d="M494 513V580M530 513V585M544 518V586" stroke="#ab8060" stroke-width="1" opacity=".65"/><circle cx="548" cy="557" r="3" fill="#dbc28a" stroke="#47372c"/><circle cx="520" cy="527" r="16" fill="none" stroke="#314b32" stroke-width="7"/><path d="M508 515 510 522M519 511 521 518M531 517 526 523M532 531 526 530M510 535 515 530" stroke="#638059" stroke-width="2"/><path d="M516 541 511 553 522 548 530 553 524 540Z" fill="#ac424b" stroke="#643336" stroke-width="1.5"/><circle cx="506" cy="526" r="2" fill="#b9494c"/><circle cx="531" cy="524" r="2" fill="#c45450"/></g><path d="M477 595V516Q520 480 563 516V595M477 595H563" fill="none" stroke="#5a514c" stroke-width="3"/></g>`;}

function car(family){
  const drawing=CAR_DRAWINGS[family.shape];
  return `<g class="arrival-vehicle" data-car="${family.color}" data-shape="${family.shape}" data-model="${family.model}"><g class="arrival-car"><ellipse cx="99" cy="97" rx="107" ry="12" fill="#101b2c" opacity=".45"/><path d="${drawing.body}" fill="${family.paint}"/><path d="${drawing.windows}" fill="#293b50" stroke-width="2.5"/>${drawing.details}${carDoors(family)}${drawing.wheels.map(x=>`<g class="arrival-wheel"><circle cx="${x}" cy="84" r="${drawing.radius+2}" fill="#252a35"/><circle cx="${x}" cy="84" r="${drawing.radius-7}" fill="#9ba5ac"/><circle cx="${x}" cy="84" r="3" fill="#52606b" stroke-width="1"/><path d="M${x-8} 84h16M${x} 76v16M${x-6} 78l12 12M${x-6} 90l12-12" stroke="#d4d7cf" stroke-width="1.5"/></g>`).join('')}<path d="M13 83h5M181 84h17" fill="none" stroke="#a7b0b0" stroke-width="2"/></g></g>`;
}
// Matches the illustrated lodge; kept separate so the house can come to life.
function houseLights(){
  const windows=[[96,503,32,55],[189,505,36,64],[239,500,58,70],[307,509,34,60],[673,504,33,61],[714,499,47,67],[773,510,21,55],[818,502,19,55],[203,375,45,38],[265,375,42,38],[368,380,27,44],[462,344,32,55],[508,335,43,57],[567,346,32,53],[657,382,24,44],[719,384,28,37],[758,387,27,35],[369,291,22,25],[692,299,19,19]];
  return `<g class="arrival-window-lights">${windows.map(([x,y,w,h])=>`<g class="arrival-light"><path d="M${x} ${y+6}Q${x+w/2} ${y-7} ${x+w} ${y+6}V${y+h}H${x}Z" fill="#ffd18b" stroke="#554249" stroke-width="2"/><path d="M${x+w/2} ${y}V${y+h}M${x} ${y+h*.45}H${x+w}" fill="none" stroke="#69514c" stroke-width="3"/></g>`).join('')}</g>
  <g class="arrival-door-glow"><path d="M479 595 561 595 613 685 423 685Z" fill="url(#arrival-door-light)"/></g>
  <g transform="translate(737 546)"><g class="arrival-fire"><path d="M-15 17Q-24 0-10-10L-6-25Q9-11 7-2L14-9Q29 15 9 21Z" fill="#ed9251"/><path d="M-5 18Q-11 8-2-4Q7 3 9 14Z" fill="#ffdf92"/></g></g>
  <g class="arrival-smoke" fill="#d7d4d0">${[0,1,2,3,4].map(i=>`<path class="arrival-smoke-wisp" data-wisp="${i}" d="M730 179Q711 162 732 147T731 117Q709 102 732 83Q765 104 748 126T755 160Q762 181 738 185Z"/>`).join('')}</g>`;
}
function artwork(){return `<svg class="arrival-scene" viewBox="0 0 1000 1000" aria-hidden="true" focusable="false"><defs><linearGradient id="arrival-door-light" x2="0" y2="1"><stop stop-color="#f9c77a" stop-opacity=".6"/><stop offset="1" stop-color="#f9c77a" stop-opacity="0"/></linearGradient><filter id="arrival-soft-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs><g class="arrival-camera"><image href="./llegada-casa.webp" width="1000" height="1000"/>${footpath()}${houseLights()}<g class="arrival-cast" stroke="#26303e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${ARRIVAL_FAMILIES.map(car).join('')}${ARRIVAL_FAMILIES.map((f,i)=>`<g data-family="${i}">${f.people.map((p,j)=>person(...p,j)).join('')}${f.dog?dog():''}</g>`).join('')}</g>${houseDoor()}</g></svg>`;}

export function playArrivalIntro({replay=false}={}){
  if(activeIntro)return activeIntro;
  try{if(!replay&&sessionStorage.getItem(SEEN))return Promise.resolve();}catch{}
  activeIntro=new Promise(resolve=>{
    const app=document.querySelector('#app'),previousFocus=document.activeElement,root=document.createElement('section');
    root.className='arrival-intro';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','arrival-title');root.setAttribute('aria-describedby','arrival-description');
    root.innerHTML=`<div class="arrival-top"><p class="arrival-eyebrow">Navidad en la sierra</p><button class="arrival-skip" type="button">Saltar</button></div><div class="arrival-story"><h1 id="arrival-title">Todos los caminos<br>nos traen a casa.</h1><p id="arrival-description" class="arrival-sr">Las familias llegan a una casa rural navideña de la sierra de Madrid. La casa se ilumina y la chimenea se enciende.</p><div class="arrival-stage">${artwork()}</div></div><div class="arrival-bottom"><p class="arrival-caption" role="status" aria-live="polite">Nuestra Navidad empieza aquí.</p><div class="arrival-progress" aria-hidden="true"><span></span></div><button class="arrival-enter" type="button">Entrar en HondoMenú</button></div>`;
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
      if(reduced){root.classList.add('is-still');caption.textContent='Ya estamos en casa.';return;}
      run(root.querySelector('.arrival-camera'),[{transform:'scale(.96)'},{transform:'scale(1.055)'}],{duration:6200,easing:'cubic-bezier(.2,.6,.35,1)'});
      run(root.querySelector('.arrival-progress span'),[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:ARRIVAL_DURATION,easing:'linear'});
      ARRIVAL_FAMILIES.forEach((family,i)=>{
        const [x,y]=family.park,car=root.querySelector(`[data-car="${family.color}"]`),arrival=family.at+1850,access=CAR_ACCESS[family.shape];
        run(car,[{transform:`translate(-300px,950px) rotate(-8deg)`,opacity:0},{transform:`translate(-240px,930px) rotate(-8deg)`,opacity:1,offset:.12},{transform:`translate(${x-45}px,${y+28}px) rotate(-4deg)`,opacity:1,offset:.83},{transform:`translate(${x}px,${y}px) rotate(0)`,opacity:1}],{delay:family.at,duration:1850,easing:'ease-in-out'});
        run(car.querySelector('.arrival-car'),[{transform:'translateY(0)'},{transform:'translateY(-3px)'},{transform:'translateY(0)'}],{delay:family.at,duration:260,iterations:7});
        ['front','rear','boot'].filter(key=>access[key]).forEach(key=>{
          if(key==='boot'&&!family.dog)return;
          const door=car.querySelector(`[data-door="${key}"]`),spec=access[key],delay=arrival+(key==='front'?120:key==='rear'?650:1700),duration=key==='front'?3500:3000;
          const opened=key==='rear'&&access.sliding?'translate(-35px,2px)':key==='boot'?`translate(${spec.hinge[0]}px,${spec.hinge[1]}px) rotate(78deg) translate(${-spec.hinge[0]}px,${-spec.hinge[1]}px)`:pivotMatrix(.48,-.52,0,1,...spec.hinge);
          run(door.querySelector('.arrival-door-leaf'),[{transform:'matrix(1,0,0,1,0,0)'},{transform:opened,offset:.2},{transform:opened,offset:.78},{transform:'matrix(1,0,0,1,0,0)'}],{delay,duration,easing:'linear'});
          later(()=>door.setAttribute('data-state','open'),delay+duration*.2);later(()=>door.setAttribute('data-state','closed'),delay+duration);
          run(door.querySelector('.arrival-door-opening'),[{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.84},{opacity:0}],{delay,duration});
        });
        const cast=root.querySelector(`[data-family="${i}"]`);
        [...cast.children].forEach((character,j)=>{
          const plan=ARRIVAL_PLANS[i][j],path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',plan.path);
          const length=path.getTotalLength(),frames=Array.from({length:101},(_,k)=>{
            const progress=k/100,p=path.getPointAtLength(length*progress),scale=progress<.1?.58+progress*3.2:Math.min(.9,.56+(p.y-584)*.00095);
            return {offset:progress,opacity:k===0||k===100?0:k<4?k/4:1,transform:`translate(${p.x}px,${p.y}px) scale(${scale})`};
          });
          character.setAttribute('data-exit',plan.exit);run(character,frames,{delay:plan.delay,duration:plan.duration,easing:'linear'});
          if(plan.isDog){
            character.querySelectorAll('.arrival-dog-leg').forEach((leg,l)=>run(leg,[{transform:`rotate(${l%2?16:-16}deg)`},{transform:`rotate(${l%2?-16:16}deg)`},{transform:`rotate(${l%2?16:-16}deg)`}],{delay:plan.delay,duration:350,iterations:Math.ceil(plan.duration/350)}));
            run(character.querySelector('.arrival-dog-tail'),[{transform:'rotate(-10deg)'},{transform:'rotate(12deg)'},{transform:'rotate(-10deg)'}],{delay:plan.delay,duration:420,iterations:Math.ceil(plan.duration/420)});
          }else{
            character.querySelectorAll('.arrival-leg').forEach((leg,l)=>run(leg,[{transform:`rotate(${l?15:-15}deg)`},{transform:`rotate(${l?-15:15}deg)`},{transform:`rotate(${l?15:-15}deg)`}],{delay:plan.delay,duration:440,iterations:Math.ceil(plan.duration/440)}));
            run(character.querySelector('.arrival-person-body'),[{translate:'0 0',rotate:'-1deg'},{translate:'0 -2px',rotate:'1deg'},{translate:'0 0',rotate:'-1deg'}],{delay:plan.delay,duration:440,iterations:Math.ceil(plan.duration/440)});
          }
        });
      });
      const firstInside=Math.min(...ARRIVAL_PLANS.flat().map(p=>p.delay+p.duration)),opens=firstInside-1300,closes=EVERYONE_INSIDE+250,doorDuration=closes-opens+700;
      const houseEntrance=root.querySelector('.arrival-house-entrance');later(()=>houseEntrance.setAttribute('data-state','open'),opens+650);later(()=>houseEntrance.setAttribute('data-state','closed'),closes+700);
      const openDoor=pivotMatrix(.14,.035,0,1,481,530);
      run(root.querySelector('.arrival-house-door-leaf'),[{transform:'matrix(1,0,0,1,0,0)'},{transform:openDoor,offset:650/doorDuration},{transform:openDoor,offset:(closes-opens)/doorDuration},{transform:'matrix(1,0,0,1,0,0)'}],{delay:opens,duration:doorDuration,easing:'linear'});
      run(root.querySelector('.arrival-house-interior'),[{opacity:0},{opacity:1,offset:550/doorDuration},{opacity:1,offset:(closes-opens)/doorDuration},{opacity:0}],{delay:opens,duration:doorDuration});
      root.querySelectorAll('.arrival-light').forEach((light,i)=>run(light,[{opacity:0},{opacity:.83}],{delay:firstInside-150+i*300,duration:1100,easing:'ease-out'}));
      run(root.querySelector('.arrival-door-glow'),[{opacity:0},{opacity:.8}],{delay:opens,duration:700});
      run(root.querySelector('.arrival-fire'),[{opacity:0},{opacity:1}],{delay:EVERYONE_INSIDE+650,duration:900});
      run(root.querySelector('.arrival-fire'),[{transform:'scale(1) skewX(-4deg)'},{transform:'scale(.95,1.08) skewX(4deg)'},{transform:'scale(1) skewX(-4deg)'}],{delay:EVERYONE_INSIDE+650,duration:800,iterations:Infinity});
      root.querySelectorAll('.arrival-smoke-wisp').forEach((wisp,i)=>run(wisp,[{opacity:0,transform:'translate(0,0) scale(.7)'},{opacity:.34,offset:.2},{opacity:0,transform:'translate(-35px,-135px) scale(1.5)'}],{delay:EVERYONE_INSIDE+1100+i*650,duration:3900,iterations:Infinity,easing:'ease-out'}));
      say('Ya estamos en casa.',EVERYONE_INSIDE+1400);
      later(finish,ARRIVAL_DURATION);
    }
    // Load the scene before starting the clock; skip and enter work during loading.
    const image=new Image();image.onload=start;image.onerror=finish;image.src=new URL('./llegada-casa.webp',import.meta.url).href;
    later(start,6000);
  });
  return activeIntro;
}
