import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARRIVAL_FAMILIES,createArrivalTimeline,frameAt,personRoute,FINAL_HOLD_SECONDS,arrivalViewport} from '../public/arrival-motion.js';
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
  assert.ok(released.every(p=>p.inside||(p.x>440&&p.y<823)));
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


test('Las familias van entrando al llegar, antes de que aparquen las siguientes',()=>{
  const {events:e}=timeline;
  assert.ok(e['person0-0Inside']<e.car1Parked);
  assert.ok(e['person0-3Inside']<e.car3Parked);
  assert.ok(e['person1-0Inside']<e.car3Parked);
  for(const frame of timeline.frames){
    assert.ok(frame.people.slice(0,15).every(p=>['waiting','walk','inside'].includes(p.mode)));
    assert.ok(frame.people.every(p=>p.greet===0));
  }
  assert.equal(Object.keys(e).filter(key=>/Gathered|greeting|group/.test(key)).length,0);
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


test('El perro sale pronto y sigue paseando mientras las personas entran',()=>{
  assert.ok(timeline.events.dogOut-timeline.events.car3Parked<1.1);
  assert.ok(timeline.events.dogPatrolLoops>=1);
  assert.ok(timeline.frames.some(f=>f.time<timeline.events.peopleInside&&f.people.at(-1).mode==='patrol'));
  const outside=timeline.frames.filter(f=>f.time>timeline.events.dogPeed&&f.time<timeline.events.peopleClosed).map(f=>f.people.at(-1));
  assert.ok(outside.every(p=>p.mode!=='wait'));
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
