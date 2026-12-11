import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARRIVAL_FAMILIES,createArrivalTimeline,frameAt,personRoute,FINAL_HOLD_SECONDS,arrivalViewport} from '../public/arrival-motion.js';
const seeded=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const timeline=createArrivalTimeline({random:seeded(0x9e3779b9)});

test('Los quince familiares y el podenco completan la llegada, cada uno desde su asiento',()=>{
  assert.equal(ARRIVAL_FAMILIES.reduce((sum,f)=>sum+f.people.length,0),15);
  for(const family of ARRIVAL_FAMILIES)family.people.forEach(([kind],j)=>{
    const route=personRoute(family,j);
    assert.equal(route.points[0][0]-family.park[0],kind==='adult'?133:73);
    assert.equal(route.exit,kind==='adult'||family.shape==='golf'?'front':'rear');
  });
  assert.ok(timeline.frames.at(-1).people.every(p=>p.inside));
  assert.ok(timeline.duration<110);
});

test('El cuarto coche frena antes del cruce y cede el paso a toda la tercera familia',()=>{
  const {events:e}=timeline;
  assert.ok(e.yieldEnd-e.yieldStart>2);
  const stopped=frameAt(timeline,(e.yieldStart+e.yieldEnd)/2).cars[3];
  assert.ok(stopped.yielding);assert.ok(stopped.speed<1);
  assert.equal(stopped.age,-1);
  const released=frameAt(timeline,e.yieldEnd).people.filter(p=>p.family===2);
  assert.ok(released.every(p=>p.roadCleared));
  for(const frame of timeline.frames){
    const car=frame.cars[3];if(!car.visible||car.age>=0||car.speed<3)continue;
    for(const person of frame.people.filter(p=>p.family===2&&p.opacity>.2&&!p.inside)){
      assert.ok(!(person.x>car.x-28&&person.x<car.x+232&&Math.abs(person.y-(car.y+100))<59));
    }
  }
});

test('Los peatones mantienen espacio entre sus cabezas al incorporarse al sendero',()=>{
  for(const frame of timeline.frames){
    const walkers=frame.people.slice(0,15).filter(p=>p.opacity>.8&&!p.inside&&p.distance>150);
    for(let i=0;i<walkers.length;i++)for(let j=i+1;j<walkers.length;j++){
      assert.ok(!(Math.abs(walkers[i].x-walkers[j].x)<18&&Math.abs(walkers[i].y-walkers[j].y)<43),`Superposición a ${frame.time}s`);
    }
  }
});

test('El perro olfatea, hace pis y llama cuando la puerta ya está cerrada; vuelve a cerrarse después',()=>{
  const {events:e}=timeline;
  assert.ok(timeline.frames.some(f=>f.people.at(-1).mode==='sniff'));
  assert.ok(timeline.frames.filter(f=>f.people.at(-1).mode==='pee').length*timeline.step>1.5);
  assert.ok(e.peopleClosed<e.dogKnock&&e.dogKnock<e.dogOpen&&e.dogOpen<e.dogInside&&e.dogInside<e.dogClosed);
  assert.equal(frameAt(timeline,e.dogKnock).house,0);
  assert.ok(frameAt(timeline,e.dogOpen+.75).house>.9);
  assert.equal(timeline.frames.at(-1).house,0);
  assert.ok(timeline.frames.at(-1).celebration);
});


test('Las familias forman un corrillo y se saludan en grupo antes de entrar',()=>{
  const {events:e}=timeline;
  const gathered=frameAt(timeline,e.allGathered),guests=gathered.people.slice(0,15);
  assert.ok(guests.every(p=>!p.inside&&p.opacity>.9));
  assert.equal(gathered.house,0);
  assert.ok(guests.some(p=>p.x<450)&&guests.some(p=>p.x>590));
  assert.ok(guests.some(p=>p.y<650)&&guests.some(p=>p.y>910));
  // All sides face the common centre when their greeting has finished.
  for(const p of guests)assert.ok(Math.abs(p.heading-Math.atan2(785-p.y,520-p.x))<.01);
  for(let family=1;family<4;family++){
    const start=e['greeting'+family+'Start'],end=e['greeting'+family+'End'];
    assert.ok(end-start>4&&end<e.entryStart);
    const greeting=frameAt(timeline,(start+end)/2).people.filter(p=>p.mode==='greet'&&p.greet>.9);
    assert.ok(greeting.length>=8,'Los saludos deben repartirse por el grupo.');
    assert.ok(new Set(greeting.map(p=>p.family)).size>=2);
  }
  const entries=Object.entries(e).filter(([name])=>/^person.*Inside$/.test(name)).map(([,time])=>time).sort((a,b)=>a-b);
  assert.equal(entries.length,15);
  assert.ok(entries[0]>e.entryStart);
  assert.ok(entries.at(-1)-entries[0]>18);
});

test('La escena final espera cinco segundos después de cerrar la puerta',()=>{
  const {events:e}=timeline;
  assert.equal(FINAL_HOLD_SECONDS,5);
  assert.equal(e.finalHold,e.dogClosed);
  assert.ok(e.finish-e.finalHold>=5&&e.finish-e.finalHold<5+timeline.step+.001);
  for(const frame of timeline.frames.filter(f=>f.time>=e.finalHold)){
    assert.equal(frame.house,0);
    assert.ok(frame.people.every(p=>p.inside));
  }
});


test('Los grupos de dos, tres y cuatro se mueven juntos y el siguiente espera al anterior',()=>{
  const patterns=new Set();
  for(const seed of [0x9e3779b9,0x243f6a88,0xb7e15162,0xdeadbeef,0x12345678,0x6a09e667]){
    const t=createArrivalTimeline({random:seeded(seed)});
    patterns.add(t.entryGroups.map(g=>g.size).join(','));
    assert.deepEqual(t.entryGroups.map(g=>g.size).sort(),[2,2,3,4,4]);
    for(const [index,group] of t.entryGroups.entries()){
      const times=group.members.map(([f,m])=>t.events['person'+f+'-'+m+'Inside']);
      assert.ok(Math.max(...times)-Math.min(...times)<3.1,'Cada grupo debe atravesar la entrada unido.');
      assert.ok(frameAt(t,group.start+.3).people.filter(p=>p.entryGroup===index&&p.mode==='enter').length===group.size);
      if(index)assert.ok(group.start-t.entryGroups[index-1].end>=1);
    }
    assert.ok(t.frames.at(-1).people.every(p=>p.inside));
  }
  assert.ok(patterns.size>=4,'Los tamaños deben cambiar entre reproducciones.');
});

test('El perro sale pronto y pasea durante los saludos y la entrada del grupo',()=>{
  assert.ok(timeline.events.dogOut-timeline.events.car3Parked<1.1);
  assert.ok(timeline.events.dogPatrolLoops>=2);
  const greetings=timeline.frames.filter(f=>f.time>=timeline.events.greeting3Start&&f.time<=timeline.events.greeting3End);
  assert.ok(greetings.every(f=>f.people.at(-1).mode==='patrol'));
  const dog=greetings.map(f=>f.people.at(-1));
  const travelled=dog.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-dog[i].x,p.y-dog[i].y),0);
  assert.ok(travelled>300);
  const beforeKnock=timeline.frames.filter(f=>f.time>timeline.events.dogPeed&&f.time<timeline.events.peopleClosed).map(f=>f.people.at(-1));
  assert.ok(beforeKnock.filter(p=>p.mode==='wait').length===0);
});

test('El paisaje cubre móviles y pantallas anchas conservando el tamaño de la escena',()=>{
  for(const [width,height] of [[393,699],[360,800],[430,932],[1280,720],[2560,1080],[1000,1000]]){
    const v=arrivalViewport(width,height);
    assert.ok(Math.abs(v.width/v.height-width/height)<.00001);
    assert.equal(Math.min(v.width,v.height),1000);
    assert.ok(v.landscapeSize>=v.width&&v.landscapeSize>=v.height);
    assert.equal(v.x+v.width/2,500);assert.equal(v.y+v.height/2,500);
  }
});
