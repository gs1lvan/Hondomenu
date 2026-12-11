import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARRIVAL_FAMILIES,ARRIVAL_DURATION,buildArrivalRoute} from '../public/arrival.js';

test('Los adultos salen delante, los hijos desde atrás y el podenco desde el maletero',()=>{
  for(const family of ARRIVAL_FAMILIES){
    family.people.forEach(([kind],index)=>{
      const route=buildArrivalRoute(family,index);
      assert.equal(route.points[0][0]-family.park[0],kind==='adult'?133:73);
      assert.equal(route.exit,kind==='adult'||family.shape==='golf'?'front':'rear');
    });
    if(family.dog){
      const route=buildArrivalRoute(family,family.people.length);
      assert.equal(route.exit,'boot');
      assert.ok(route.points[1][0]<family.park[0]);
    }
  }
});

test('Después de bajar, los recorridos rodean las carrocerías y terminan dentro de la casa',()=>{
  for(const family of ARRIVAL_FAMILIES){
    for(let index=0;index<family.people.length+(family.dog?1:0);index++){
      const route=buildArrivalRoute(family,index);
      for(let segment=2;segment<route.points.length-1;segment++){
        const [a,b]=[route.points[segment],route.points[segment+1]];
        for(let t=0;t<=1;t+=.025){
          const [px,py]=a.map((v,k)=>v+(b[k]-v)*t);
          for(const parked of ARRIVAL_FAMILIES){
            const [x,y]=parked.park;
            assert.ok(!(px>x-8&&px<x+214&&py>y-12&&py<y+108),`${family.model}: recorrido dentro de ${parked.model}`);
          }
        }
      }
      assert.deepEqual(route.points.at(-1),[520,584]);
      assert.ok(route.delay+route.duration<ARRIVAL_DURATION-3000);
    }
  }
});
