import assert from 'node:assert/strict';
import test from 'node:test';
import {plots,housingLines} from '../src/housing-plan.js';
import {homeDirectory} from '../src/housing-stops.js';
import {interior} from '../src/interior.js';
import {locate,arc} from '../src/ring-layout.js';
import {guidedWalk} from '../src/tour.js';
import {stops,walker} from '../src/walk.js';

const geo=interior(),w=walker(geo);
w.resize(1440,900);
const dt=.09,run=new Set(['ShiftLeft']),idle=new Set();
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
function go(room,goal){
  let ticks=0;
  while(distance(w.point,goal)>.012&&ticks++<40)w.update(run,dt,goal);
  assert.ok(distance(w.point,goal)<.012,room.id+' obstructed before '+goal);
}

test('All 681 numbered doors admit the walking controller and close independently',()=>{
  assert.equal(homeDirectory.length,681);
  const gaps=geo.roomDoors.filter(d=>d.gap&&d.near);
  for(const [i,room] of plots.entries()){
    assert.equal(homeDirectory[i].name,room.id);
    w.jump(i+stops.length);
    assert.equal(w.floor,room.level);
    const outside=w.point.slice(),inside=locate(room.pose,0,1.14);
    assert.equal(gaps.filter(d=>d.level===w.floor&&d.near(inside)).length,1);
    go(room,inside);
    assert.equal(w.place,room.id);
    go(room,outside);
    for(let j=0;j<6;j++)w.update(idle,dt);
    assert.ok(!w.moving);
  }
});

test('The guided route visits both banks of quarters and the transporter, riding all five levels',()=>{
  const route=guidedWalk(w,'habitat'),visited=new Set(),levels=[w.floor];
  let elapsed=0,walked=0;
  while(elapsed<245&&!route.error&&!route.done){
    const p=w.point.slice(),eye=w.camera.position.clone();
    const delta=[.016,.034,.047,.023][route.step%4];
    route.tick(delta);elapsed+=delta;
    if(levels.at(-1)!==w.floor)levels.push(w.floor);
    else walked+=distance(w.point,p);
    assert.ok(eye.distanceTo(w.camera.position)<8*delta+.002);
    visited.add(w.place);
  }
  assert.equal(route.error,'');
  assert.ok(route.done);
  assert.deepEqual(levels,[4,20,21,18,19,4]);
  for(const name of ['Quarters 14-003','Quarters 15-007','Habitat transporter 1']){
    assert.ok(visited.has(name),name);
  }
  assert.ok(distance(w.point,arc(housingLines[0].theta))<.013);
  assert.ok(Math.abs(walked-289.56)<.25);
});
