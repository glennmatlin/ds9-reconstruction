import test from 'node:test';
import assert from 'node:assert/strict';
import {frame,walker,stops} from '../src/walk.js';
import {locate} from '../src/ring-layout.js';
import {deliveryRadius,deliveryStarts,deliveryPoint,receivingSites,goodsBends} from '../src/delivery-plan.js';
import {deliveryArc} from '../src/delivery-visit.js';
import {deliveryLinks} from '../src/delivery-links.js';
import {receivingRoutes} from '../src/commercial-receiving.js';
import {mallPoint} from '../src/promenade-plan.js';
import {interior} from '../src/interior.js';
import {floorGrid} from '../src/map.js';
import {guidedWalk} from '../src/tour.js';

const g=interior(),w=walker(g),keys=new Set(['ShiftLeft']);
w.resize(1280,800);
const first=stops.indexOf(deliveryStarts[0]);
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
function reach(to,dt=.043){
  const limit=Math.ceil(distance(to,w.point)/dt)+24;
  let length=0;
  for(let k=0;distance(to,w.point)>.008&&k<limit;k++){
    const eye=w.camera.position.clone();
    w.update(keys,dt,to);
    const d=eye.distanceTo(w.camera.position);
    assert.ok(d<4.1*dt,'jump toward '+to);
    assert.ok(Math.abs(w.camera.position.y-frame.deck-1.64)<.003);
    length+=d;
  }
  assert.ok(distance(to,w.point)<.01,'stopped at '+w.point+' on the way to '+to);
  return length;
}

test('the entire delivery circuit is continuous in both directions on the original Promenade slab',()=>{
  assert.equal(deliveryLinks.length,6);
  assert.equal(receivingSites.length,9);
  assert.equal(goodsBends.length,3);
  assert.equal(deliveryStarts.at(-1).section,'Freight');
  assert.equal(deliveryStarts.filter(s=>s.section==='Freight delivery').length,19);
  const grid=floorGrid(0,g.walls[0]);
  for(const s of deliveryStarts.filter(s=>!s.level)){
    assert.equal(grid.cells[grid.index(s.point)],2,s.name+' isolated from the original airlock');
  }
  for(const sign of [-1,1]){
    w.jump(first);
    let d=0;
    const dt=sign>0?.020:.066;
    const start=deliveryLinks[0].bearing;
    for(const p of deliveryArc(start,start+sign*360))d+=reach(p,dt);
    assert.ok(distance(w.point,deliveryStarts[0].point)<.01);
    assert.ok(Math.abs(d-2*Math.PI*deliveryRadius)<.20,d+' m around the delivery loop');
  }
});

test('each access spur and receiving threshold supports a continuous return walk',()=>{
  const path=[...deliveryLinks,...receivingSites].sort((a,b)=>a.bearing-b.bearing);
  w.jump(first);
  let angle=deliveryLinks[0].bearing;
  for(const site of path){
    const {pose,bearing,kind}=site;
    for(const p of deliveryArc(angle,bearing))reach(p);
    if(kind==='gate'||kind==='lift'){
      const v=mallPoint(bearing);
      for(const offset of [-.67,0,.67]){
        reach(locate(pose,offset,-2.4));
        reach(locate(pose,offset,site.mouth+2.9));
        assert.match(w.place,/^Promenade/);
        reach(locate(pose,offset,-2.4));
      }
      reach(deliveryPoint(bearing));reach(v);reach(deliveryPoint(bearing));
    }else{
      const {path}=receivingRoutes[kind];
      for(const p of [...path,...path.toReversed()]){
        reach(locate(pose,...p));
        if(p[1]>.02)assert.equal(w.place,site.id);
      }
    }
    reach(deliveryPoint(bearing));angle=bearing;
  }
});

test('a transfer starts in a real spoke hold and proceeds on foot through a goods lift to the gift shop',()=>{
  for(const dt of [1/24,.072]){
    const tour=guidedWalk(w,'delivery');
    const pending=['Stores 120° A01','Habitat junction','Goods lift 3','Delivery loop · Arc 2',
      'Receiving floor 3','Merchant cages 3','Chilled store 3','Security gate 1','Promenade · Arc 2','Station Gift Shop'];
    let d=0;
    for(let t=0;t<400&&!tour.done&&!tour.error;t+=dt){
      const before=w.camera.position.clone();
      if(w.place===pending[0])pending.shift();
      tour.tick(dt);
      const move=w.camera.position.distanceTo(before);
      assert.ok(move<11.16*dt,'abrupt move at step '+tour.step);
      d+=move;
    }
    assert.equal(tour.error,'');
    assert.ok(tour.done);
    assert.deepEqual(pending,[]);
    assert.equal(w.floor,0);
    assert.equal(w.place,'Station Gift Shop');
    assert.ok(Math.abs(d-527.1)<.50,'delivery travelled '+d);
  }
});
