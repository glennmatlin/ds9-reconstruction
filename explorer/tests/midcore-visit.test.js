import assert from 'node:assert/strict';
import test from 'node:test';
import {locate,arc} from '../src/ring-layout.js';
import {lodgings,clinics,wards,lane,links} from '../src/midcore-plan.js';
import {roomDirectory} from '../src/midcore-stops.js';
import {homeDirectory} from '../src/housing-stops.js';
import {interior} from '../src/interior.js';
import {guidedWalk} from '../src/tour.js';
import {stops,walker} from '../src/walk.js';

const geo=interior(),w=walker(geo);
const dt=.083,brisk=new Set(['ShiftLeft']),idle=new Set();
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
function reach(target,name){
  const budget=12+Math.ceil(distance(w.point,target)/.13);
  for(let i=0;i<budget&&distance(w.point,target)>.011;i++)w.update(brisk,dt,target);
  assert.ok(distance(w.point,target)<.012,name+' blocked before '+target+' at '+w.point);
}
function follow(site,plan){
  for(const p of plan.path)reach(locate(site.pose,...p),site.id);
}

test('all 343 transient addresses have independent working entrances and reachable washrooms',()=>{
  assert.equal(new Set(roomDirectory.map(s=>s.name.slice(-6))).size,1024);
  for(const [i,room] of lodgings.entries()){
    const n=i+homeDirectory.length;
    assert.equal(roomDirectory[n].name,room.id);
    w.jump(stops.length+n);
    assert.equal(w.floor,room.level);
    const inside=locate(room.pose,0,1.2);
    assert.equal(geo.roomDoors.filter(d=>d.level===w.floor&&d.near(inside)).length,1);
    reach(inside,room.id);assert.equal(w.place,room.id);
    follow(room,geo.network.midcore.suite);
    for(let j=0;j<7;j++)w.update(idle,dt);
    assert.ok(!w.moving);
    assert.equal(w.place,'Mid-Core Level '+room.number);
  }
});

test('the walker reaches all clinic plans and returns from both wards into the Core circuit',()=>{
  for(const site of clinics){
    const start=stops.findIndex(s=>s.name===site.id);
    w.jump(start);
    const plan=geo.network.midcore.support[site.index];
    assert.equal(w.place,site.id);
    const at=plan.path.findIndex(p=>distance(p,plan.views[0].point)<.001);
    if(at===-1)reach(locate(site.pose,...plan.path[1]),site.id);
    else for(let j=at;j>0;j--)reach(locate(site.pose,...plan.path[j]),site.id);
    follow(site,plan);
    assert.notEqual(w.place,site.id);
  }
  w.jump(13);
  let bearing=0;
  for(const theta of links){
    for(;bearing<=theta;bearing+=4)reach(arc(bearing,80),'Core circuit');
    reach(arc(theta,lane),'Passage '+theta);
    const ward=wards.find(w=>w.theta===theta);
    if(ward)follow(ward,geo.network.midcore.ward);
    reach(arc(theta,80),'Return '+theta);
  }
});

test('the Mid-Core visit walks to recovery, a lodging and a lift on every level and returns via the same crossover',()=>{
  const route=guidedWalk(w,'midcore'),visited=new Set(),levels=[w.floor];
  let elapsed=0,walked=0;
  while(elapsed<300&&!route.error&&!route.done){
    const p=w.point,eye=w.camera.position.clone(),delta=[.016,.034,.047,.023][route.step%4];
    route.tick(delta);elapsed+=delta;
    if(levels.at(-1)!==w.floor)levels.push(w.floor);
    else walked+=distance(w.point,p);
    assert.ok(eye.distanceTo(w.camera.position)<9.3*delta+.01);
    visited.add(w.place);
  }
  assert.equal(route.error,'');
  assert.ok(route.done);
  assert.deepEqual(levels,[4,23,24,25,22,4]);
  for(const name of ['Recovery ward 1','Mid-Core aid 15-1','Lodging 14-212','Mid-Core lift 1'])assert.ok(visited.has(name));
  assert.ok(distance(w.point,[104,0])<.013);
  assert.ok(Math.abs(walked-400.41)<.25);
});
