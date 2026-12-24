import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {bladeButton} from '../src/blade-panel.js';
import {bladeLine,bladeStacks} from '../src/blade-plan.js';
import {bladeVisit,crossBlade} from '../src/blade-visit.js';
import {bladeDirectory} from '../src/blade-stops.js';
import {deck,locate} from '../src/ring-layout.js';
import {roomDirectory} from '../src/midcore-stops.js';
import {interior} from '../src/interior.js';
import {guidedWalk} from '../src/tour.js';
import {stops,walker} from '../src/walk.js';

const geo=interior(),keys=new Set(['ShiftLeft']);
const visitor=walker(geo);
visitor.resize(1440,920);
const dt=.05;

function step(target){
  const before=visitor.camera.position.clone();
  visitor.update(keys,dt,target);
  assert.ok(before.distanceTo(visitor.camera.position)<.852,'nonphysical displacement at '+visitor.place);
}
function go(p){
  for(let k=0;k<280;k++){
    if(Math.hypot(p[0]-visitor.point[0],p[1]-visitor.point[1])<.01)return;
    step(p);
  }
  assert.fail('Blocked at '+visitor.point+' toward '+p+' on '+visitor.place);
}
function ray(stop,x,y,z){
  const [u,d]=locate(stop.world,x,z);
  const dir=new Vector3(u,stop.world.y+deck+y,d).sub(visitor.camera.position).normalize();
  const prior=visitor.camera.getWorldDirection(new Vector3());
  visitor.turn((Math.atan2(-prior.x,-prior.z)-Math.atan2(-dir.x,-dir.z))/2.12,
    (Math.asin(prior.y)-Math.asin(dir.y))/2.12);
  return visitor.panelHit(.5,.5);
}
function operate(slot=0){
  visitor.use(slot);
  assert.ok(visitor.moving);
  for(let i=0;i<1280&&visitor.moving;i++)step();
  assert.equal(visitor.moving,false);
}
function ride(line,i,n,project=false){
  const from=line.stops[i],to=line.stops[n];
  go(locate(from,0,1.56));
  assert.equal(visitor.context(),line.call);
  if(project)assert.equal(ray(from,1.128,1.41,.20),true,line.name+' call '+i);
  operate();
  go(locate(from,0,-1.42));
  const ordinal=line.choices[i].indexOf(n);
  assert.equal(visitor.choices.length,41);
  assert.equal(visitor.choices[ordinal],to.name);
  if(project){
    const {x,y,z}=bladeButton(n);
    assert.equal(ray(from,x,y,z-1.42),[true,'alternate','third','fourth'][ordinal]??ordinal,line.name+' '+i+' to '+n);
  }
  operate(ordinal);
  assert.equal(visitor.floor,to.level);
  assert.ok(Math.abs(visitor.camera.position.y-to.world.y-deck-1.64)<.001);
  go(locate(to,0,1.56));
}

test('the six terminal decks each serve 41 distinct connected pairs of rooms without a position reset',()=>{
  const seen=new Set();
  for(const stack of bladeStacks){
    const {tip,decks}=stack;
    const crew=bladeLine(tip,'crew'),cargo=bladeLine(tip,'cargo');
    const {start}=bladeVisit(stack);
    visitor.jump(start);
    const origin=visitor.camera.position.clone();
    go([1.56,0]);ride(crew,0,1,true);
    for(const area of decks){
      const n=area.n;
      const enter=n%2?'crew':'cargo',leave=n%2?'cargo':'crew';
      const room=area[enter];
      go(locate(room.pose,room.jamb,enter==='crew'?2:-1.4));
      assert.equal(visitor.place,room.id);
      seen.add(visitor.place);
      for(const {point} of crossBlade(area,enter))go(point);
      assert.equal(visitor.place,area[leave].id);
      seen.add(visitor.place);
      ride(n%2?cargo:crew,n,n===41?0:n+1,n===1||n===40||n===41);
    }
    go([1.56,0]);go(stops[start].point);
    assert.equal(visitor.place,tip.name);
    assert.ok(origin.distanceTo(visitor.camera.position)<.012);
  }
  assert.equal(seen.size,492);
  for(const [i,view] of bladeDirectory.entries()){
    assert.ok(seen.has(view.name));
    visitor.jump(stops.length+roomDirectory.length+i);
    assert.equal(visitor.place,view.name);
  }
});

test('guided pylon inspection uses two shafts and four passages and returns to its original terminal',()=>{
  const {steps}=bladeVisit();
  assert.ok(steps.some(s=>s.slot>3));
  const walk=guidedWalk(visitor,'blades');
  const start=visitor.camera.position.clone(),places=new Set();
  let meters=0;
  for(let i=0;i<12000&&!walk.done&&!walk.error;i++){
    const before=visitor.camera.position.clone(),rest=visitor.progress===null;
    walk.tick(dt);
    const delta=before.distanceTo(visitor.camera.position);
    assert.ok(delta<.852,'jump at '+walk.step);
    if(rest&&visitor.progress===null)meters+=delta;
    places.add(visitor.place);
  }
  assert.equal(walk.error,'');
  assert.ok(walk.done);
  assert.equal([...places].filter(name=>name.endsWith('Passage')).length,4);
  assert.equal([...places].filter(name=>name.endsWith('lift')).length,2);
  assert.ok(start.distanceTo(visitor.camera.position)<.012);
  assert.ok(Math.abs(meters-467.23)<.2,'Walked '+meters.toFixed(2)+' m');
});
