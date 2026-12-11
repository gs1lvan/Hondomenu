// Deterministic choreography: all participants share the same clock and ground.
export const ARRIVAL_FAMILIES=[
  {color:'pistacho',paint:'#b8ca7c',shape:'c3-picasso',model:'Citroën C3 Picasso',park:[150,670],at:.8,people:[['adult',null,'#6a7d68'],['adult',null,'#b67b74'],['boy',13,'#7596a8'],['girl',13,'#b28bba']]},
  {color:'gris',paint:'#a7adb5',shape:'kangoo',model:'Renault Kangoo',park:[630,670],at:6.2,people:[['adult',null,'#8e708e'],['adult',null,'#b49572'],['girl',9,'#b87c8e'],['girl',12,'#8eaaa5']]},
  {color:'blanco',paint:'#eee9de',shape:'golf',model:'Volkswagen Golf',park:[170,790],at:12.8,people:[['adult',null,'#967866'],['adult',null,'#7e94a6'],['girl',13,'#b89b60']]},
  {color:'gris oscuro',paint:'#555d68',shape:'xsara-picasso',model:'Citroën Xsara Picasso',park:[630,790],at:17,people:[['adult',null,'#a9917e'],['adult',null,'#9b7894'],['boy',14,'#738eaf'],['boy',19,'#7c9278']],dog:true},
];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function makePath(points){
  const sampled=[points[0]];
  for(let i=1;i<points.length-1;i++){
    const [a,b,c]=[points[i-1],points[i],points[i+1]],ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]),r=Math.min(14,ab/3,bc/3);
    const p=b.map((v,k)=>v-(v-a[k])*r/ab),q=b.map((v,k)=>v+(c[k]-v)*r/bc);sampled.push(p);
    for(let n=1;n<=8;n++){const t=n/8;sampled.push(p.map((v,k)=>(1-t)**2*v+2*(1-t)*t*b[k]+t*t*q[k]));}
  }
  sampled.push(points.at(-1));
  let length=0;const lengths=[0];for(let i=1;i<sampled.length;i++){length+=Math.hypot(sampled[i][0]-sampled[i-1][0],sampled[i][1]-sampled[i-1][1]);lengths.push(length);}
  return {points:sampled,lengths,length};
}
export function atDistance(path,distance){
  const d=clamp(distance,0,path.length);let lo=1,hi=path.lengths.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(path.lengths[mid]<d)lo=mid+1;else hi=mid;}
  const [a,b]=[path.points[lo-1],path.points[lo]],span=path.lengths[lo]-path.lengths[lo-1],t=span?(d-path.lengths[lo-1])/span:0;
  return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,heading:Math.atan2(b[1]-a[1],b[0]-a[0])};
}
// A loose circle leaves a shared centre for greetings, without fixed couples.
const CIRCLE=Array.from({length:15},(_,i)=>{const a=-Math.PI/2+i*Math.PI*2/15;return [Math.round(520+95*Math.cos(a)),Math.min(920,Math.round(785+160*Math.sin(a)))];});
CIRCLE[5]=[590,850];
const MEETING_SPOTS=[[13,2,12,3],[0,1,14,4],[11,10,5],[6,7,8,9]].map(indices=>indices.map(i=>CIRCLE[i]));
// Open the circle from the entrance outwards, leaving room for those behind.
const ENTRY_ORDER=[[1,0],[1,2],[1,1],[0,0],[0,1],[0,2],[0,3],[2,0],[1,3],[2,1],[2,2],[3,3],[3,0],[3,2],[3,1]];
export function makeEntryGroups(random=Math.random){
  const sizes=[2,3,4,2,4];
  for(let i=sizes.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[sizes[i],sizes[j]]=[sizes[j],sizes[i]];}
  let offset=0;return sizes.map(size=>{const members=ENTRY_ORDER.slice(offset,offset+size);offset+=size;return members;});
}
export function arrivalViewport(width,height){
  const aspect=Math.max(1,width)/Math.max(1,height),w=aspect>=1?1000*aspect:1000,h=aspect>=1?1000:1000/aspect;
  return {x:(1000-w)/2,y:(1000-h)/2,width:w,height:h,landscapeSize:Math.max(1850,w,h)};
}
export const FINAL_HOLD_SECONDS=5;
// A small ground grid routes guests around the greeting groups, keeping the
// centre aisle and the parked cars clear. It runs only when a route is assigned.
function meetingPath(start,end,obstacles){
  const step=5,x0=390,y0=575,w=48,h=82;
  const key=(x,y)=>y*w+x,cell=p=>[clamp(Math.round((p[0]-x0)/step),0,w-1),clamp(Math.round((p[1]-y0)/step),0,h-1)];
  const [sx,sy]=cell(start),[ex,ey]=cell(end),goal=key(ex,ey),initial=key(sx,sy);
  const allowed=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&!obstacles.some(p=>Math.abs(x0+x*step-p[0])<23&&Math.abs(y0+y*step-p[1])<56);
  const open=new Set([initial]),came=new Map(),cost=new Map([[initial,0]]);
  const estimate=k=>Math.hypot(k%w-ex,Math.floor(k/w)-ey);
  while(open.size){
    let current=null,best=Infinity;for(const k of open){const score=cost.get(k)+estimate(k);if(score<best){best=score;current=k;}}
    if(current===goal){
      const cells=[];for(let k=current;k!==undefined;k=came.get(k))cells.unshift([x0+(k%w)*step,y0+Math.floor(k/w)*step]);
      return [start,...cells.slice(1,-1),end];
    }
    open.delete(current);const x=current%w,y=Math.floor(current/w);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const nx=x+dx,ny=y+dy;if(!allowed(nx,ny)||dx&&dy&&(!allowed(x+dx,y)||!allowed(x,y+dy)))continue;
      const next=key(nx,ny),value=cost.get(current)+Math.hypot(dx,dy);
      if(value<(cost.get(next)??Infinity)){cost.set(next,value);came.set(next,current);open.add(next);}
    }
  }
  throw new Error('No hay paso libre hasta el grupo de bienvenida.');
}
export function personRoute(family,index){
  const [x,y]=family.park,front=family.people[index][0]==='adult',exit=front||family.shape==='golf'?'front':'rear',seat=front?133:73,lane=index%2?21:-21;
  const points=[[x+seat,y+65]];
  if(!front&&family.shape==='golf')points.push([x+133,y+65]);
  if(exit==='front')points.push([x+105,y+104],[x+101,y+148],[x+107,y+157]);
  else if(family.shape==='kangoo')points.push([x+104,y+100],[x+111,y+148],[x+113,y+157]);
  else points.push([x+51,y+105],[x+49,y+148],[x+67,y+157]);
  if(x<500)points.push([x+230,y+157],[x+246,y+133]);
  else if(family.dog)points.push([x-43,982],[x-57,982]);
  else points.push([x-43,y+157],[x-57,y+132]);
  const meeting=MEETING_SPOTS[ARRIVAL_FAMILIES.indexOf(family)][index];
  const spots=MEETING_SPOTS.flat(),obstacles=spots.slice(0,spots.indexOf(meeting));
  points.push(...meetingPath(points.at(-1),meeting,obstacles).slice(1));
  return {exit,points,path:makePath(points),meeting};
}
export function carRoute(index){
  const common=[[-270,930],[-80,935],[45,900],[80,850]],ends=[[[100,785],[115,715],[150,670]],[[150,850],[330,850],[490,810],[620,725],[630,670]],[[170,790]],[[10,870],[200,880],[400,880],[590,850],[640,815],[630,790]]];
  const points=index===3?[[-270,930],[-80,935],[10,900],...ends[3]]:[...common,...ends[index]];
  const path=makePath(points);let hold=Infinity;
  if(index===3){for(let d=0;d<path.length;d+=1){const p=atDistance(path,d);if(Math.hypot(p.x-10,p.y-870)<4){hold=d;break;}}}
  return {path,hold};
}
export const personalSpace=(a,b)=>Math.abs(a.x-b.x)<32&&Math.abs(a.y-b.y)<72;
export function doorOpen(age,kind){
  const start=kind==='front'?.2:kind==='rear'?2.65:.15,end=kind==='front'?7.7:kind==='rear'?8.1:3.2;
  return clamp((age-start)/.65)*clamp((end-age)/.65);
}

export function createArrivalTimeline({random=Math.random}={}){
  const dt=.04,frames=[],events={},cars=ARRIVAL_FAMILIES.map((f,i)=>({route:carRoute(i),distance:0,speed:0,arrivedAt:null,...atDistance(carRoute(i).path,0),yielding:false}));
  const people=ARRIVAL_FAMILIES.flatMap((f,i)=>f.people.map((_,j)=>({family:i,member:j,...personRoute(f,j),distance:0,startedAt:null,inside:false,x:f.park[0]+(j<2?133:73),y:f.park[1]+65,heading:0,mode:'waiting',opacity:0,metAt:null,greet:0,roadCleared:false,entryGroup:null,entrySpeed:55})));
  const dog={family:3,member:4,isDog:true,exit:'boot',distance:0,startedAt:null,inside:false,x:637,y:855,heading:0,mode:'waiting',opacity:0,phase:0,phaseAt:null};
  const dogStages=[
    {mode:'walk',points:[[637,855],[620,900],[640,936],[870,936],[920,910]]},
    {mode:'sniff',duration:.65},
    {mode:'walk',points:[[920,910],[950,850],[940,795]]},
    {mode:'sniff',duration:.65},
    {mode:'pee',duration:1.8},
    {mode:'patrol',points:[[940,795],[925,730],[905,668],[865,646],[867,738],[885,820],[940,795]]},
    {mode:'walk',points:[[940,795],[930,720],[886,640],[612,640],[562,628],[536,613]]},
    {mode:'wait'}, {mode:'knock',duration:1.8},
    {mode:'enter',points:[[536,613],[532,599],[526,582]]},
  ].map(s=>({...s,path:s.points?makePath(s.points):null}));
  const findPerson=([family,member])=>people.find(p=>p.family===family&&p.member===member);
  const greetings=ARRIVAL_FAMILIES.map((_,family)=>({family,start:null,end:null}));
  const entryGroups=makeEntryGroups(random).map((ids,index)=>({id:index,people:ids.map(findPerson),start:null,end:null}));
  let peopleClosedAt=null,dogOpenAt=null,dogClosedAt=null,firstOpenAt=null,entryAt=null,nextGroup=0,groupDue=null;
  for(let tick=0;tick<3500;tick++){
    const time=tick*dt;
    for(let i=0;i<cars.length;i++){
      const car=cars[i],family=ARRIVAL_FAMILIES[i];car.yielding=false;if(time<family.at||car.arrivedAt!==null)continue;
      const third=people.filter(p=>p.family===2),clear=third.every(p=>p.inside||p.roadCleared);
      const gate=i===3&&!clear?car.route.hold:Infinity,remaining=gate-car.distance;
      let target=Math.min(108,Math.sqrt(Math.max(0,remaining)*90));
      if(i===3&&remaining<3&&!clear){target=0;car.yielding=true;if(events.yieldStart===undefined)events.yieldStart=time;}
      const proposedDistance=Math.min(car.route.path.length,car.distance+Math.max(0,car.speed+(target-car.speed)*Math.min(1,dt*3))*dt,gate),proposed=atDistance(car.route.path,proposedDistance);
      const occupied=people.some(p=>p.opacity>.2&&!p.inside&&p.x>proposed.x-28&&p.x<proposed.x+232&&Math.abs(p.y-(proposed.y+100))<59);
      if(occupied){target=0;car.yielding=true;}else{car.distance=proposedDistance;Object.assign(car,proposed);}
      car.speed+=(target-car.speed)*Math.min(1,dt*3);
      if(i===3&&clear&&events.yieldStart!==undefined&&events.yieldEnd===undefined)events.yieldEnd=time;
      if(car.distance>=car.route.path.length-.1){car.arrivedAt=time;car.speed=0;events['car'+i+'Parked']=time;}
    }
    for(const person of people){
      const car=cars[person.family];if(car.arrivedAt===null||person.inside)continue;
      const due=car.arrivedAt+.95+person.member*1.7;if(time<due)continue;
      if(person.startedAt===null){if(people.some(p=>p!==person&&p.opacity>.2&&!p.inside&&personalSpace(person,p)))continue;person.startedAt=time;person.mode='walk';}
      if(person.mode!=='walk'&&person.mode!=='enter')continue;
      const entering=person.mode==='enter',next=Math.min(person.path.length,person.distance+(entering?person.entrySpeed:77)*dt),pose=atDistance(person.path,next);
      const blocked=people.some(other=>{
        if(other===person||other.opacity<=.3||other.inside)return false;
        // Members of the same group may walk abreast, keeping heads separate.
        if(entering&&other.mode==='enter'&&other.entryGroup===person.entryGroup){
          return Math.abs(pose.x-other.x)<19&&Math.abs(pose.y-other.y)<45&&Math.hypot(pose.x-other.x,pose.y-other.y)<Math.hypot(person.x-other.x,person.y-other.y);
        }
        // Guests keep their own space while joining the circle.
        const nearMeeting=other.metAt!==null&&other.mode!=='enter';
        if(nearMeeting)return Math.abs(pose.x-other.x)<21&&Math.abs(pose.y-other.y)<52;
        const corridor=person.x>470&&person.x<565&&person.y<850&&person.distance>220;
        const moving=other.mode==='walk'||other.mode==='enter';
        const ahead=!moving||!entering&&other.mode==='enter'||(corridor?(other.y<person.y-12||(Math.abs(other.y-person.y)<=12&&other.startedAt<=person.startedAt)):other.startedAt<=person.startedAt);
        if(!ahead)return false;
        const future=atDistance(other.path,Math.min(other.path.length,other.distance+(moving?58:0)));
        return (corridor&&moving?[other,future]:[other]).some(p=>personalSpace(pose,p)&&Math.hypot(pose.x-p.x,pose.y-p.y)<Math.hypot(person.x-p.x,person.y-p.y));
      });
      if(!blocked){person.distance=next;Object.assign(person,pose);}
      if(person.x>400&&person.y<900&&person.distance>200)person.roadCleared=true;
      person.opacity=entering?clamp((person.path.length-person.distance)/10):clamp(person.distance/12);
      if(entering&&person.path.length-person.distance<105&&firstOpenAt===null){firstOpenAt=time;events.peopleOpen=time;}
      if(person.distance>=person.path.length-.1){
        if(entering){person.inside=true;person.opacity=0;person.mode='inside';events['person'+person.family+'-'+person.member+'Inside']=time;}
        else{person.metAt=time;person.mode='gather';events['person'+person.family+'-'+person.member+'Gathered']=time;}
      }
    }
    for(const greeting of greetings){
      if(greeting.start===null&&people.filter(p=>p.family===greeting.family).every(p=>p.metAt!==null)){
        greeting.start=time+.3;greeting.end=greeting.start+4.4;
        events['greeting'+greeting.family+'Start']=greeting.start;events['greeting'+greeting.family+'End']=greeting.end;
      }
    }
    for(const person of people){
      if(person.metAt===null||person.mode==='enter'||person.inside)continue;
      person.greet=0;person.heading=Math.atan2(785-person.y,520-person.x);
      // Each arrival prompts a ripple of waves and nods around the group.
      for(const greeting of greetings){
        if(greeting.start===null||person.family>greeting.family)continue;
        const offset=((person.family*4+person.member)%5)*.24,start=greeting.start+offset,end=greeting.end;
        const amount=clamp((time-start)/.45)*clamp((end-time)/.55);
        if(amount>person.greet){
          person.greet=amount;
          const others=people.filter(p=>p!==person&&p.metAt!==null&&p.family<=greeting.family);
          const target=others[(Math.floor((time-greeting.start)/1.1)+person.member+others.length)%others.length];
          if(target&&amount>.1)person.heading=Math.atan2(target.y-person.y,target.x-person.x);
        }
      }
      person.mode=person.greet>0?'greet':'gather';
    }
    if(entryAt===null&&greetings.every(g=>g.end!==null&&time>=g.end)){
      entryAt=time+.8;groupDue=entryAt;events.allGathered=time;events.entryStart=entryAt;
    }
    const currentGroup=entryGroups[nextGroup-1];
    if(currentGroup&&currentGroup.end===null&&currentGroup.people.every(p=>p.inside)){
      currentGroup.end=time;events['group'+currentGroup.id+'End']=time;groupDue=time+1.1+random()*.7;
    }
    if(entryAt!==null&&nextGroup<entryGroups.length&&time>=groupDue&&(!currentGroup||currentGroup.end!==null)){
      const group=entryGroups[nextGroup],sorted=[...group.people].sort((a,b)=>a.x-b.x||a.y-b.y);
      group.start=time;events['group'+group.id+'Start']=time;
      const obstacles=people.filter(p=>!group.people.includes(p)&&!p.inside&&p.mode!=='enter').map(p=>[p.x,p.y]);
      sorted.forEach((person,index)=>{
        const four=sorted.length===4,lane=four?(index<2?-24:24):sorted.length===3?(index-1)*25:(index?22:-22),row=four?index%2:0;
        const approach=meetingPath([person.x,person.y],[520+lane,580],obstacles);
        person.path=makePath([...approach,[520+lane*.86,578]]);
        person.entryRow=row;person.entryGroup=group.id;person.distance=0;person.greet=0;person.mode='enter';person.startedAt=time;
      });
      const together=Math.max(1.7,...sorted.map(p=>p.path.length/66));
      sorted.forEach(p=>p.entrySpeed=p.path.length/(together+p.entryRow*.8));nextGroup++;
    }
    if(people.every(p=>p.inside)&&peopleClosedAt===null){events.peopleInside=time;peopleClosedAt=time+1.35;events.peopleClosed=peopleClosedAt;}
    if(cars[3].arrivedAt!==null&&time>=cars[3].arrivedAt+.95&&!dog.inside){
      if(dog.startedAt===null){dog.startedAt=time;dog.phaseAt=time;events.dogOut=time;}
      const stage=dogStages[dog.phase];dog.mode=stage.mode;
      if(stage.path){
        const next=Math.min(stage.path.length,dog.distance+(stage.mode==='enter'?37:98)*dt),pose=atDistance(stage.path,next);
        if(!people.some(p=>p.opacity>.3&&!p.inside&&Math.abs(pose.x-p.x)<29&&Math.abs(pose.y-p.y)<44)){dog.distance=next;Object.assign(dog,pose);}
        if(dog.distance>=stage.path.length-.1){if(stage.mode==='patrol'&&(peopleClosedAt===null||time<peopleClosedAt+.3)){dog.distance=0;dog.phaseAt=time;events.dogPatrolLoops=(events.dogPatrolLoops??0)+1;}else{dog.phase++;dog.distance=0;dog.phaseAt=time;if(dog.phase===dogStages.length){dog.inside=true;dog.mode='inside';dog.opacity=0;events.dogInside=time;dogClosedAt=time+1.2;events.dogClosed=dogClosedAt;}}}
      }else if(stage.mode==='wait'){
        if(peopleClosedAt!==null&&time>peopleClosedAt+.8){dog.phase++;dog.phaseAt=time;events.dogKnock=time;dogOpenAt=time+1.8;events.dogOpen=dogOpenAt;}
      }else if(time-dog.phaseAt>=stage.duration){
        events[stage.mode==='pee'?'dogPeed':stage.mode==='knock'?'dogKnocked':'dogSniffed']=time;dog.phase++;dog.distance=0;dog.phaseAt=time;
        if(stage.mode==='knock')dog.phaseAt=time+.65;
      }
      if(dog.mode==='enter'&&dogOpenAt!==null&&time<dogOpenAt+.7)dog.distance=0;
      if(!dog.inside)dog.opacity=clamp((time-dog.startedAt)/.3);
    }
    let house=firstOpenAt===null?0:clamp((time-firstOpenAt)/.65);
    if(peopleClosedAt!==null)house*=clamp((peopleClosedAt-time)/.65);
    if(dogOpenAt!==null)house=Math.max(house,clamp((time-dogOpenAt)/.65)*(dogClosedAt===null?1:clamp((dogClosedAt-time)/.65)));
    frames.push({time,house,celebration:peopleClosedAt!==null&&time>peopleClosedAt,cars:cars.map(c=>({x:c.x,y:c.y,heading:c.heading,speed:c.speed,yielding:c.yielding,visible:time>=ARRIVAL_FAMILIES[cars.indexOf(c)].at,age:c.arrivedAt===null?-1:time-c.arrivedAt})),people:[...people,dog].map(p=>({x:p.x,y:p.y,heading:p.heading,opacity:p.opacity,mode:p.mode,inside:p.inside,family:p.family,member:p.member,exit:p.exit,distance:p.distance,greet:p.greet??0,entryGroup:p.entryGroup??null,roadCleared:p.roadCleared??false})),knocking:dog.mode==='knock'});
    if(dogClosedAt!==null&&time>=dogClosedAt+FINAL_HOLD_SECONDS){events.finalHold=dogClosedAt;events.finish=time;break;}
  }
  if(!events.finish)throw new Error('La llegada no ha terminado: hay un recorrido bloqueado.');
  return {frames,events,duration:events.finish,step:dt,entryGroups:entryGroups.map(g=>({id:g.id,size:g.people.length,start:g.start,end:g.end,members:g.people.map(p=>[p.family,p.member])}))};
}
export function frameAt(timeline,seconds){return timeline.frames[Math.min(timeline.frames.length-1,Math.max(0,Math.round(seconds/timeline.step)))];}
