import {ARRIVAL_FAMILIES,createArrivalTimeline,frameAt,doorOpen,carRoute,arrivalViewport} from './arrival-motion.js';
export {ARRIVAL_FAMILIES} from './arrival-motion.js';
const SEEN='hondomenu-llegada-navidad-v6';
const INTRO_PLAYBACK_RATE=1.3;
let activeIntro=null;
function pivotMatrix(a,b,c,d,x,y){return `matrix(${a},${b},${c},${d},${x-a*x-c*y},${y-b*x-d*y})`;}
function footpath(){
  return `<g class="arrival-footpath" stroke-linecap="round" stroke-linejoin="round"><path d="M501 610C508 665 484 715 480 770S499 895 469 1000L570 1000C584 900 542 836 552 770S545 665 540 610Z" fill="#b7aea0" fill-opacity=".24" stroke="#5d6267" stroke-opacity=".45" stroke-width="2"/>
  ${[670,790].flatMap(y=>[
    `<path d="M390 ${y+128}Q380 ${y+70} 405 ${y+24}Q438 ${y+3} 515 ${y+9}"/>`,
    `<path d="M581 ${y+128}Q567 ${y+68} 577 ${y+24}L532 ${y+9}"/>`
  ]).map(d=>`<g fill="none" stroke="#9b9c96" stroke-opacity=".25" stroke-width="19">${d}</g>`).join('')}
  ${Array.from({length:15},(_,i)=>{const y=626+i*25,cx=520+Math.sin(i*.65)*8,w=14+i*.7;return `<path d="M${cx-w} ${y}l${w+3} -3 ${w-1} 4 -2 12 -${w+1} 2 -${w-2} -4Z" fill="${i%2?'#b8b2a7':'#9da09b'}" fill-opacity=".55" stroke="#646b6c" stroke-opacity=".55" stroke-width="1.3"/>`;}).join('')}</g>`;
}

function person(kind,age,coat,index){
  const adult=kind==='adult'||age>=18,height=adult?103:age<=9?74:88;
  const hair=(kind==='girl'||kind==='adult'&&index===1)?'<path d="M-14-89Q-22-70-17-63L-10-71M12-89Q23-75 18-61L10-72" fill="#372e32"/>':'';
  return `<g class="arrival-person" data-kind="${kind}" data-age="${age??''}"><g class="arrival-person-body" transform="scale(${height/103})"><ellipse cy="2" rx="17" ry="4" fill="#111c2c" opacity=".28"/><g class="arrival-leg left"><path d="M-6-30-8-3-15 0"/></g><g class="arrival-leg right"><path d="M6-30 9-3 16 0"/></g><path d="M-10-71-17-30Q0-25 16-31L10-71Z" fill="${coat}"/><path d="M-4-70 2-34M-11-62 11-61M-13-52 13-51" fill="none" stroke="#e9ddc9" stroke-width="2" opacity=".45"/><path class="arrival-arm" d="M-12-66-22-42M12-66 23-45" fill="none"/><g class="arrival-greeting-arm" opacity="0"><path d="M-12-66-22-42M12-66Q24-64 26-86" fill="none" stroke="${coat}" stroke-width="5"/><g class="arrival-greeting-hand"><path d="M26-86 27-93M26-90 23-95M27-90 30-95" fill="none" stroke="#e6ccb2" stroke-width="3"/></g></g><path d="M-3-76-3-69 4-68 4-76" fill="#d5b9a0"/>${hair}<ellipse cy="-86" rx="12" ry="17" fill="#e6ccb2"/><path d="M-12-90Q-9-112 12-96L13-86Q6-94-1-93L-6-83Z" fill="${index%2?'#665047':'#39333a'}"/><g class="arrival-face"><ellipse cx="-4" cy="-86" rx="2.8" ry="4.2" fill="#f8edda" stroke-width="1"/><ellipse cx="5" cy="-85" rx="2.8" ry="4.2" fill="#f8edda" stroke-width="1"/><path d="M-4-85v2M5-84v2M-2-77q4 3 7-1" fill="none" stroke-width="1.3"/></g><g class="arrival-back-hair" opacity="0"><ellipse cy="-86" rx="11" ry="15" fill="#53433e"/><path d="M-5-95-7-78M3-98 5-80" stroke="#77614d" stroke-width="1.3" fill="none"/></g>${age!==null&&age<=14?`<path d="M-12-98Q0-110 12-97L12-92-12-93Z" fill="${coat}"/><circle cy="-106" r="4" fill="#e4d7c8"/>`:''}<path d="M-12-71Q-3-65 12-72L10-66-1-65-5-51-10-53-7-67Z" fill="${index%2?'#beaf84':'#a44f59'}" stroke-width="1.5"/></g></g>`;
}
function dog(){return `<g class="arrival-dog" data-kind="podenco"><g class="arrival-dog-body"><ellipse cx="-3" cy="2" rx="27" ry="4" fill="#111c2c" opacity=".23"/><path class="arrival-dog-tail" d="M-22-20Q-34-36-38-31" fill="none"/>${[-17,-8,14,21].map((x,i)=>`<g class="arrival-dog-leg" data-leg="${i}"><path d="M${x} -21 ${x+(i%2?4:-3)} 0" fill="none"/></g>`).join('')}<path d="M-22-27Q-3-38 20-30L25-19Q0-12-22-20Z" fill="#b9784a"/><path d="M-6-30 3-32 8-20-2-17Z" fill="#ead4bb" stroke="none"/><g class="arrival-dog-head"><path d="M19-29 27-40 39-39 47-31 34-27 24-18Z" fill="#b9784a"/><path d="M26-39 24-65Q35-66 34-41M35-39 39-62Q47-60 42-36" fill="#c68c5e"/><circle cx="36" cy="-35" r="2" fill="#f7ead5" stroke-width="1"/><circle cx="46" cy="-31" r="2" fill="#202535"/></g><path d="M25-35 22-24" stroke="#9b3d4c" stroke-width="3"/><path class="arrival-dog-pee" d="M-9-15Q-23-19-28-2" fill="none" stroke="#c6b36a" stroke-width="1.6" opacity="0"/></g></g>`;}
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
  return `<g class="arrival-vehicle" data-car="${family.color}" data-shape="${family.shape}" data-model="${family.model}"><g class="arrival-car"><ellipse cx="99" cy="97" rx="107" ry="12" fill="#101b2c" opacity=".45"/><path d="${drawing.body}" fill="${family.paint}"/><path d="${drawing.windows}" fill="#293b50" stroke-width="2.5"/>${drawing.details}${carDoors(family)}${drawing.wheels.map(x=>`<g class="arrival-wheel"><circle cx="${x}" cy="84" r="${drawing.radius+2}" fill="#252a35"/><circle cx="${x}" cy="84" r="${drawing.radius-7}" fill="#9ba5ac"/><circle cx="${x}" cy="84" r="3" fill="#52606b" stroke-width="1"/><path d="M${x-8} 84h16M${x} 76v16M${x-6} 78l12 12M${x-6} 90l12-12" stroke="#d4d7cf" stroke-width="1.5"/></g>`).join('')}<circle class="arrival-brake-light" cx="9" cy="61" r="4" fill="#d06559" stroke="none"/><path d="M13 83h5M181 84h17" fill="none" stroke="#a7b0b0" stroke-width="2"/></g></g>`;
}
function iParty(x,y,w,h){
  if(y<495||w<30)return '';
  const id=`arrival-pane-${x}-${y}`,tree=x+w*.76;
  return `<defs><clipPath id="${id}"><path d="M${x} ${y+6}Q${x+w/2} ${y-7} ${x+w} ${y+6}V${y+h}H${x}Z"/></clipPath></defs><g class="arrival-window-party" clip-path="url(#${id})" opacity="0"><path d="M${tree} ${y+15}l-9 22h5l-8 15h24l-8-15h5Z" fill="#4d714e" opacity=".65"/><g class="arrival-window-shadow" fill="#493e44" opacity=".35"><ellipse cx="${x+w*.31}" cy="${y+h*.51}" rx="4" ry="6"/><path d="M${x+w*.31-3} ${y+h*.51+5}l-4 23h15l-4-23Z"/></g>${['#df4f62','#d5ac49','#4f9faf','#67ac75'].map((color,j)=>`<circle class="arrival-festive-bulb" cx="${x+5+j*(w-10)/3}" cy="${y+15+(j%2)*6}" r="2.3" fill="${color}"/>`).join('')}</g>`;
}
function approachRoad(){return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${[0,1,2,3].map(i=>{const p=carRoute(i).path.points;const d=p.map((v,j)=>`${j?'L':'M'}${v[0]+100} ${v[1]+100}`).join('');return `<path d="${d}" stroke="#444b50" stroke-opacity=".2" stroke-width="86"/><path d="${d}" stroke="#a89a87" stroke-opacity=".2" stroke-width="76"/>`;}).join('')}</g>`;}
// Matches the illustrated lodge; kept separate so the house can come to life.
function houseLights(){
  const windows=[[96,503,32,55],[189,505,36,64],[239,500,58,70],[307,509,34,60],[673,504,33,61],[714,499,47,67],[773,510,21,55],[818,502,19,55],[203,375,45,38],[265,375,42,38],[368,380,27,44],[462,344,32,55],[508,335,43,57],[567,346,32,53],[657,382,24,44],[719,384,28,37],[758,387,27,35],[369,291,22,25],[692,299,19,19]];
  return `<g class="arrival-window-lights">${windows.map(([x,y,w,h])=>`<g class="arrival-light"><path d="M${x} ${y+6}Q${x+w/2} ${y-7} ${x+w} ${y+6}V${y+h}H${x}Z" fill="#ffd18b" stroke="#554249" stroke-width="2"/>${iParty(x,y,w,h)}<path d="M${x+w/2} ${y}V${y+h}M${x} ${y+h*.45}H${x+w}" fill="none" stroke="#69514c" stroke-width="3"/></g>`).join('')}</g>
  <g class="arrival-door-glow"><path d="M479 595 561 595 613 685 423 685Z" fill="url(#arrival-door-light)"/></g>
  <g transform="translate(737 546)"><g class="arrival-fire"><path d="M-15 17Q-24 0-10-10L-6-25Q9-11 7-2L14-9Q29 15 9 21Z" fill="#ed9251"/><path d="M-5 18Q-11 8-2-4Q7 3 9 14Z" fill="#ffdf92"/></g></g>
  <g class="arrival-smoke" fill="#d7d4d0">${[0,1,2,3,4].map(i=>`<path class="arrival-smoke-wisp" data-wisp="${i}" d="M730 179Q711 162 732 147T731 117Q709 102 732 83Q765 104 748 126T755 160Q762 181 738 185Z"/>`).join('')}</g>`;
}
function artwork(){return `<svg class="arrival-scene" viewBox="0 0 1000 1000" aria-hidden="true" focusable="false"><defs><clipPath id="arrival-stage-clip"><rect class="arrival-world-clip" width="1000" height="1000"/></clipPath><filter id="arrival-art-feather"><feGaussianBlur stdDeviation="8"/></filter><mask id="arrival-art-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000"><path d="M48 626 38 478 72 451 76 357 157 320 214 277 272 277 316 306 356 301 373 228 412 224 450 260 490 240 535 212 579 248 625 281 690 259 690 153 772 153 772 300 839 325 894 366 898 445 884 480 902 626Z" fill="#fff" filter="url(#arrival-art-feather)"/></mask><linearGradient id="arrival-door-light" x2="0" y2="1"><stop stop-color="#f9c77a" stop-opacity=".6"/><stop offset="1" stop-color="#f9c77a" stop-opacity="0"/></linearGradient><filter id="arrival-soft-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs><image class="arrival-landscape" data-src="./llegada-paisaje.webp" x="-425" y="-425" width="1850" height="1850"/><g class="arrival-camera" clip-path="url(#arrival-stage-clip)"><image class="arrival-scene-art" data-src="./llegada-casa.webp?v=hojas-nieve-1" width="1000" height="1000" mask="url(#arrival-art-mask)"/>${approachRoad()}${footpath()}${houseLights()}${houseDoor()}<g class="arrival-cast" stroke="#30323a" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">${ARRIVAL_FAMILIES.map(car).join('')}${ARRIVAL_FAMILIES.map((f,i)=>`<g data-family="${i}">${f.people.map((p,j)=>person(...p,j)).join('')}${f.dog?dog():''}</g>`).join('')}</g><g class="arrival-knock" opacity="0" fill="none" stroke="#e7d2ab" stroke-width="2"><path d="M545 560q6 4 0 8M551 556q11 8 0 16"/></g></g></svg>`;}

function fitArrivalViewport(root){
  const svg=root.querySelector('.arrival-scene'),landscape=root.querySelector('.arrival-landscape'),clip=root.querySelector('.arrival-world-clip');
  const fit=()=>{
    const {width,height}=root.getBoundingClientRect(),v=arrivalViewport(width,height),size=v.landscapeSize;
    svg.setAttribute('viewBox',`${v.x} ${v.y} ${v.width} ${v.height}`);
    for(const [key,value] of Object.entries({x:(1000-size)/2,y:(1000-size)/2,width:size,height:size}))landscape.setAttribute(key,value);
    for(const key of ['x','y','width','height'])clip.setAttribute(key,v[key]);
  };
  fit();const observer=new ResizeObserver(fit);observer.observe(root);return ()=>observer.disconnect();
}

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const svgGroup=()=>document.createElementNS('http://www.w3.org/2000/svg','g');
function prepareScene(root){
  const world=root.querySelector('.arrival-cast'),entities=[],cars=[...world.querySelectorAll('.arrival-vehicle')];
  const doors=cars.map((car,family)=>[...car.querySelectorAll('.arrival-car-door')].map(assembly=>{
    const kind=assembly.dataset.door,opening=assembly.querySelector('.arrival-door-opening'),leaf=assembly.querySelector('.arrival-door-leaf'),node=svgGroup();
    assembly.before(opening);node.classList.add('arrival-door-entity');node.dataset.family=family;node.dataset.door=kind;node.append(leaf);assembly.remove();world.append(node);entities.push({node,depth:0});
    return {node,leaf,opening,kind,spec:CAR_ACCESS[ARRIVAL_FAMILIES[family].shape][kind]};
  }));
  const people=ARRIVAL_FAMILIES.flatMap((f,i)=>{
    const group=world.querySelector(`[data-family="${i}"]`),nodes=[...group.children];
    nodes.forEach((node,j)=>{node.dataset.family=i;node.dataset.member=j;world.append(node);});group.remove();return nodes;
  });
  // The dog is last in this array, matching the choreography snapshots.
  const front=svgGroup(),leaf=root.querySelector('.arrival-house-door-leaf'),entrance=root.querySelector('.arrival-house-entrance'),frame=entrance.lastElementChild;
  front.classList.add('arrival-house-front');front.append(leaf,frame);world.append(front);
  [...cars,...people].forEach(node=>entities.push({node,depth:0}));entities.push({node:front,depth:595});
  return {world,entities,cars,doors,people,front,houseLeaf:leaf,entrance,interior:root.querySelector('.arrival-house-interior'),glow:root.querySelector('.arrival-door-glow'),lights:[...root.querySelectorAll('.arrival-light')],parties:[...root.querySelectorAll('.arrival-window-party')],shadows:[...root.querySelectorAll('.arrival-window-shadow')],bulbs:[...root.querySelectorAll('.arrival-festive-bulb')],fire:root.querySelector('.arrival-fire'),smoke:[...root.querySelectorAll('.arrival-smoke-wisp')],knock:root.querySelector('.arrival-knock'),camera:root.querySelector('.arrival-camera'),order:''};
}
function drawScene(scene,timeline,time,still=false){
  const a=frameAt(timeline,time),b=frameAt(timeline,time+timeline.step),mix=clamp((time-a.time)/timeline.step),lerp=(x,y)=>x+(y-x)*mix;
  const depth=new Map(),event=timeline.events;
  scene.cars.forEach((node,i)=>{
    const car=a.cars[i],next=b.cars[i],x=lerp(car.x,next.x),y=lerp(car.y,next.y),angle=car.age>=0?0:clamp(car.heading*180/Math.PI,-24,24);
    node.setAttribute('transform',`translate(${x} ${y}) rotate(${angle} 100 90)`);node.style.opacity=car.visible?'1':'0';node.dataset.traffic=car.yielding?'yielding':car.age>=0?'parked':'driving';depth.set(node,y+102);
    node.querySelector('.arrival-brake-light').setAttribute('fill',car.yielding?'#ff785f':'#a54c4e');
    node.querySelectorAll('.arrival-wheel').forEach(w=>{const cx=w.querySelector('circle').getAttribute('cx');w.setAttribute('transform',`rotate(${car.age<0?time*car.speed*2:0} ${cx} 84)`);});
    scene.doors[i].forEach(door=>{
      const open=still?0:doorOpen(car.age,door.kind);door.node.style.opacity=car.visible&&open>.001?'1':'0';door.node.setAttribute('transform',`translate(${x} ${y}) rotate(${angle} 100 90)`);door.node.dataset.state=open>.8?'open':open>0?'moving':'closed';door.opening.style.opacity=open;
      const [hx,hy]=door.spec.hinge;
      const transform=door.kind==='rear'&&CAR_ACCESS[ARRIVAL_FAMILIES[i].shape].sliding?`translate(${-35*open} 2)`:
        door.kind==='boot'?`translate(${hx} ${hy}) rotate(${78*open}) translate(${-hx} ${-hy})`:pivotMatrix(1-.52*open,-.52*open,0,1,hx,hy);
      door.leaf.setAttribute('transform',transform);depth.set(door.node,y+131+open*12);
    });
  });
  scene.people.forEach((node,i)=>{
    const p=a.people[i],q=b.people[i],x=lerp(p.x,q.x),y=lerp(p.y,q.y),greet=lerp(p.greet,q.greet),dog=p.exit==='boot',scale=clamp(.57+(y-584)*.00082,.56,.9),walking=p.mode==='walk'||p.mode==='enter'||p.mode==='patrol',facing=Math.cos(p.heading)<-.25?-1:1;
    node.style.opacity=p.opacity;node.setAttribute('transform',`translate(${x} ${y}) scale(${scale*facing} ${scale})`);node.dataset.exit=p.exit;node.dataset.phase=p.mode;
    const car=a.cars[p.family];depth.set(node,p.distance<78&&p.mode==='walk'?car.y+105:y);
    if(dog){
      node.querySelectorAll('.arrival-dog-leg').forEach((leg,j)=>{
        let angle=walking?Math.sin(time*16+j%2*Math.PI)*16:0;
        if(p.mode==='pee'&&j===0)angle=-68;if(p.mode==='knock'&&j===3)angle=-45+Math.sin(time*13)*20;
        const px=[-17,-8,14,21][j];leg.setAttribute('transform',`translate(${px} -21) rotate(${angle}) translate(${-px} 21)`);
      });
      node.querySelector('.arrival-dog-head').setAttribute('transform',`rotate(${p.mode==='sniff'?28+Math.sin(time*5)*5:0} 23 -30)`);
      node.querySelector('.arrival-dog-tail').setAttribute('transform',`rotate(${Math.sin(time*7)*11} -22 -20)`);
      node.querySelector('.arrival-dog-pee').style.opacity=p.mode==='pee'?.65:0;
    }else{
      node.querySelectorAll('.arrival-leg').forEach((leg,j)=>leg.setAttribute('transform',`rotate(${walking?Math.sin(time*13+j*Math.PI)*14:0} ${j?6:-6} -30)`));
      node.querySelector('.arrival-arm').style.opacity=1-greet;node.querySelector('.arrival-greeting-arm').style.opacity=greet;
      node.querySelector('.arrival-greeting-hand').setAttribute('transform',`rotate(${greet*Math.sin(time*8+p.member)*14} 26 -86)`);
      const back=Math.sin(p.heading)<-.4;node.querySelector('.arrival-face').style.opacity=back?0:1;node.querySelector('.arrival-back-hair').style.opacity=back?1:0;
      const body=node.querySelector('.arrival-person-body'),age=node.dataset.age,height=node.dataset.kind==='adult'||Number(age)>=18?103:Number(age)<=9?74:88;
      body.setAttribute('transform',`translate(0 ${walking?Math.sin(time*26)*1.3:greet*Math.sin(time*4+p.member)*.9}) scale(${height/103})`);
    }
  });
  scene.entities.forEach(e=>e.depth=depth.get(e.node)??595);
  const ordered=[...scene.entities].sort((x,y)=>x.depth-y.depth),order=ordered.map(e=>scene.entities.indexOf(e)).join(',');
  if(order!==scene.order){for(const e of ordered)scene.world.append(e.node);scene.order=order;}
  const open=a.house;scene.entrance.dataset.state=open>.9?'open':open>.05?'moving':'closed';scene.interior.style.opacity=open;
  scene.houseLeaf.setAttribute('transform',pivotMatrix(1-.86*open,.035*open,0,1,481,530));
  scene.glow.style.opacity=open*.65;scene.knock.style.opacity=a.knocking?.6+Math.sin(time*12)*.3:0;
  scene.lights.forEach((light,i)=>light.style.opacity=.86*clamp((time-event['person0-0Inside']-i*.23)/1.2));
  scene.parties.forEach(p=>p.style.opacity=a.celebration?1:0);
  scene.shadows.forEach((shadow,i)=>shadow.setAttribute('transform',`translate(${still?0:Math.sin(time*.7+i*2)*4} 0)`));
  scene.bulbs.forEach((bulb,i)=>bulb.style.opacity=still?.8:.35+.65*(.5+.5*Math.sin(time*2+i*1.7)));
  const warm=clamp((time-event.peopleInside-.3)/1.2);scene.fire.style.opacity=warm;scene.fire.setAttribute('transform',`scale(${.97+Math.sin(time*8)*.025} ${1+Math.sin(time*9)*.04})`);
  scene.smoke.forEach((wisp,i)=>{const u=(time*.25+i*.2)%1;wisp.style.opacity=warm*Math.sin(u*Math.PI)*.3;wisp.setAttribute('transform',`translate(${-35*u} ${-135*u})`);});
  scene.camera.setAttribute('transform',`translate(500 550) scale(${.965+.035*clamp(time/8)}) translate(-500 -550)`);
  return a;
}

export function playArrivalIntro({replay=false}={}){
  if(activeIntro)return activeIntro;
  try{if(!replay&&sessionStorage.getItem(SEEN))return Promise.resolve();}catch{}
  activeIntro=new Promise(resolve=>{
    const app=document.querySelector('#app'),previousFocus=document.activeElement,root=document.createElement('section');
    root.className='arrival-intro';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Llegada navideña a la casa rural');
    root.innerHTML=`<div class="arrival-stage">${artwork()}</div><div class="arrival-controls"><div class="arrival-progress" aria-hidden="true"><span></span></div><button class="arrival-enter" type="button">Saltar intro</button></div><div class="arrival-blackout" aria-hidden="true"></div>`;
    document.body.append(root);const cleanupLayout=fitArrivalViewport(root);app.inert=true;document.body.classList.add('arrival-playing');
    const enter=root.querySelector('.arrival-enter'),progress=root.querySelector('.arrival-progress span');const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;let frameId,timer,finished=false,closing=false,started=false,cleanupVisibility=()=>{};
    function complete(){
      if(finished)return;finished=true;cancelAnimationFrame(frameId);clearTimeout(timer);cleanupVisibility();cleanupLayout();document.removeEventListener('keydown',onKey);
      try{sessionStorage.setItem(SEEN,'1');}catch{}
      app.inert=false;document.body.classList.remove('arrival-playing');root.remove();
      if(previousFocus?.isConnected&&previousFocus!==document.body)previousFocus.focus();activeIntro=null;resolve();
    }
    function finish({immediate=false}={}){
      if(finished||closing)return;
      if(immediate){complete();return;}
      closing=true;cancelAnimationFrame(frameId);clearTimeout(timer);cleanupVisibility();enter.disabled=true;
      root.dataset.phase='fade-to-black';root.classList.add('is-fading');
      timer=setTimeout(()=>{
        root.dataset.phase='reveal-app';root.classList.add('is-revealing');
        timer=setTimeout(complete,reduced?120:850);
      },reduced?120:900);
    }
    function onKey(e){if(e.key==='Escape'){e.preventDefault();finish();}if(e.key==='Tab'){e.preventDefault();enter.focus();}}
    document.addEventListener('keydown',onKey);enter.addEventListener('click',finish);enter.focus({preventScroll:true});
    function start(){
      if(started||finished||closing)return;started=true;clearTimeout(timer);
      let timeline;try{timeline=createArrivalTimeline();}catch{finish({immediate:true});return;}
      const scene=prepareScene(root);
      if(reduced){drawScene(scene,timeline,timeline.duration,true);root.dataset.phase='final';root.classList.add('is-ready');timer=setTimeout(finish,5000);return;}
      const finalHold=timeline.events.finalHold;
      const duration=finalHold/INTRO_PLAYBACK_RATE+(timeline.duration-finalHold);
      let elapsed=0,previous=performance.now();
      const visibility=()=>{previous=performance.now();};document.addEventListener('visibilitychange',visibility);cleanupVisibility=()=>document.removeEventListener('visibilitychange',visibility);
      function step(now){
        if(finished||closing)return;if(!document.hidden)elapsed+=(now-previous)/1000;previous=now;
        const time=Math.min(elapsed*INTRO_PLAYBACK_RATE,finalHold)+Math.max(0,elapsed-finalHold/INTRO_PLAYBACK_RATE);
        const state=drawScene(scene,timeline,Math.min(time,timeline.duration));root.classList.add('is-ready');root.dataset.phase=state.knocking?'dog-knocking':state.people.at(-1).mode;
        root.dataset.traffic=state.cars[3].yielding?'yielding':'clear';progress.style.transform=`scaleX(${Math.min(1,elapsed/duration)})`;
        if(elapsed>=duration){finish();return;}frameId=requestAnimationFrame(step);
      }
      frameId=requestAnimationFrame(step);
    }
    const images=[...root.querySelectorAll('image[data-src]')];let pending=images.length;
    for(const image of images){
      image.addEventListener('load',()=>{if(--pending===0)start();},{once:true});
      image.addEventListener('error',()=>finish({immediate:true}),{once:true});
      image.setAttribute('href',new URL(image.dataset.src,import.meta.url).href);
    }
    timer=setTimeout(()=>finish({immediate:true}),15000);
  });
  return activeIntro;
}
