import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARRIVAL_FAMILIES,createArrivalTimeline,frameAt,personRoute,FINAL_HOLD_SECONDS} from '../public/arrival-motion.js';
const timeline=createArrivalTimeline();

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
  for(let i=1;i<entries.length;i++)assert.ok(entries[i]-entries[i-1]>.8,'La entrada debe ser escalonada.');
  assert.ok(entries.at(-1)-entries[0]>24);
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
