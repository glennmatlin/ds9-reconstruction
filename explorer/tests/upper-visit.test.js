import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {walker,stops} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {locate} from '../src/ring-layout.js';
import {stairRoute} from '../src/ops-stair.js';
import {stairWells,ringPoint,commercialRooms,arcadeLane,arcadeGate} from '../src/upper-plan.js';
import {bridgeSites} from '../src/upper-bridges.js';

const geo=interior(),w=walker(geo),upper=geo.network.upper;
const brisk=new Set(['ShiftLeft']);
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
function follow(path,dt=.064){
  for(const point of path){
    const limit=12+Math.ceil(distance(w.point,point)/(2*dt));
    for(let i=0;i<limit&&distance(w.point,point)>.011;i++){
      const eye=w.camera.position.clone(),start=w.floor;
      w.update(brisk,dt,point);
      assert.ok(eye.distanceTo(w.camera.position)<4.3*dt+.006,
        'discontinuity '+start+' to '+w.floor+' at '+w.point+' on the way to '+point);
    }
    assert.ok(distance(w.point,point)<.012,w.place+' blocked at '+w.point+' heading to '+point);
  }
}
function seek(name){
  const index=stops.findIndex(s=>s.name===name);assert.notEqual(index,-1,name);w.jump(index);
}

test('all 47 commercial rooms open to the same two circular streets',()=>{
  const seen=new Set();
  for(const level of [29,30]){
    seek('Level '+(level-24)+' lobby');
    follow([ringPoint(0)]);
    const rooms=commercialRooms.filter(p=>p.level===level);
    for(let i=0;i<=360;i++){
      follow([ringPoint(i)]);
      for(const site of rooms.filter(p=>p.bearing===i)){
        const path=upper.plans[site.kind].path.map(p=>locate(site.pose,...p));
        follow(path.slice(0,4));assert.equal(w.place,site.id);
        follow(path.slice(4));assert.ok(distance(w.point,ringPoint(i))<.012);
        assert.equal(w.floor,level);seen.add(site.id);
      }
    }
  }
  assert.equal(seen.size,47);
});

test('the same floors meet at both ends of every stair and bridge, including exact doorway seams',()=>{
  for(const dt of [.064,.037]){
    seek('Ops stairway');follow(stairRoute,dt);assert.equal(w.floor,27);
    follow(stairRoute.toReversed(),dt);assert.equal(w.floor,3);
    seek('Arcade passage');follow([arcadeGate,[-6,-12.26]],dt);assert.equal(w.floor,2);
    follow([arcadeGate,arcadeLane],dt);assert.equal(w.floor,30);
    for(const s of stairWells){
      seek(s.id);
      const path=upper.market.path.map(a=>locate(s.pose,...a));
      follow(path,dt);assert.equal(w.floor,30);
      follow(path.toReversed(),dt);assert.equal(w.floor,29);
    }
    for(const s of bridgeSites){
      seek(s.hall.name+' bridge');
      follow(s.path.slice(5),dt);assert.equal(w.floor,0);
      follow(s.path.toReversed(),dt);assert.equal(w.floor,30);
    }
  }
});

for(const [key,floors,length,names] of [
  ['command',[3,26,27,28,29,30,2,0],398.96,['Command briefing','Atmospheric handling','Lift C','Transfer landing','Holosuite 5','Quark’s stairs','Quark’s']],
  ['market',[2,30,29,30,0],323.71,['Holosuite','Holosuite 5','Promenade office 1','Passenger lounge 1','Garden court bridge','Garden court']]
]){
  test('continuous '+key+' visit across the public levels',()=>{
    const route=guidedWalk(w,key),visited=new Set(),levels=[w.floor];
    let elapsed=0,walked=0;
    while(elapsed<300&&!route.error&&!route.done){
      const p=w.point,eye=w.camera.position.clone(),delta=[.016,.034,.047,.023][route.step%4];
      route.tick(delta);elapsed+=delta;
      if(levels.at(-1)!==w.floor)levels.push(w.floor);
      else walked+=distance(w.point,p);
      assert.ok(eye.distanceTo(w.camera.position)<9.3*delta+.01);
      visited.add(w.place);
    }
    assert.equal(route.error,'');assert.ok(route.done);
    assert.deepEqual(levels,floors);
    for(const name of names)assert.ok(visited.has(name),name);
    assert.ok(Math.abs(walked-length)<.25,'walked '+walked+' m, expected '+length+' m');
  });
}
