import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {coverName,landings} from '../src/hangar-layout.js';
import {deck,locate} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {interior} from '../src/interior.js';
import {walker,stops} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {departure} from '../src/flight.js';
import {flightSpace} from '../src/flight-space.js';
import {pilot} from '../src/runabout.js';

const model=station(),rooms=interior(),{fleet}=rooms.network.launch;
const visitor=walker(rooms,model),ship=visitor.runabout,none=new Set();
const tolerance=.0002;
const close=(a,b)=>assert.ok(a.distanceTo(b)<tolerance,a.toArray()+' vs '+b.toArray());
const start=letter=>stops.findIndex(s=>s.name===(letter==='A'?'Helm':'Bay '+letter+' · Cockpit'));
const roof=letter=>model.getObjectByName(coverName(letter));
const closed=roof('A').children.map(o=>o.position.clone());
const home=({berth})=>new Vector3(berth.x,deck,berth.z);
function parked(rig){
  close(rig.body.position,new Vector3(rig.berth.x,0,rig.berth.z));
  assert.ok(Math.abs(Math.sin(rig.body.rotation.y-rig.berth.angle))<1e-6);
  roof(rig.station.letter).children.forEach((leaf,i)=>close(leaf.position,closed[i]));
}
function until(phase,check=()=>{}){
  for(let i=0;i<2800&&ship.phase!==phase;i++){
    visitor.update(none,1/30);
    if(i%15===0)check();
  }
  assert.equal(ship.phase,phase);
}
test('a single visitor can board, launch, steer and return to each original seat',()=>{
  assert.deepEqual(fleet.map(r=>r.station.letter),['A','B','D']);
  for(const rig of [fleet[1],fleet[0],fleet[2],fleet[1]]){
    const {station:{letter},berth}=rig;
    visitor.jump(start(letter));
    assert.equal(visitor.context(),'Take pilot seat');
    visitor.turn((visitor.heading-berth.angle)/2.12,(visitor.tilt+.471)/2.12);
    assert.ok(visitor.panelHit(.5,.5),'wrong chair hit in '+letter);
    const entry=visitor.camera.position.clone();
    visitor.use();
    until('ready');
    assert.equal(ship.bay,letter);
    close(ship.position,home(rig));
    close(visitor.camera.position,rig.body.localToWorld(new Vector3(...pilot)));
    const stationary=()=>fleet.filter(q=>q!==rig).forEach(parked);
    const world=flightSpace(model,rig.station);
    visitor.use();
    until('fly',stationary);
    close(ship.position,departure(21.63,berth).pos);
    assert.ok(Math.abs(Math.hypot(ship.position.x,ship.position.z)-425)<tolerance);
    assert.ok(roof(letter).children.every(leaf=>Math.abs(leaf.position.x)>19));
    const [x,z]=locate(berth,0,0);
    const direction=new Vector3(x,0,z).normalize();
    const nose=new Vector3(0,0,-1).applyQuaternion(rig.body.quaternion);
    assert.ok(nose.dot(direction)<-.93,'does not face the core at handover');
    const initial=ship.position;
    visitor.turn(.114,-.103);
    const throttle=new Set(['KeyD','Space']);
    for(let i=0;i<65;i++){
      visitor.update(throttle,.05);
      if(i%8===0)assert.ok(world.clear(ship.position));
    }
    assert.ok(ship.position.distanceTo(initial)>130);
    visitor.use();
    until('dock',()=>assert.ok(world.clear(ship.position)));
    until('ready',stationary);
    close(ship.position,home(rig));
    visitor.use(1);until('foot');
    close(visitor.camera.position,entry);
    fleet.forEach(parked);
  }
});
test('each local flight tour walks in from its own door and returns through it',()=>{
  for(const rig of fleet){
    const {letter}=rig.station;
    visitor.jump(start(letter));
    const guide=guidedWalk(visitor,'flight');
    const visited=new Set();
    for(let i=0;i<4800&&!guide.done&&!guide.error;i++){
      guide.tick(.05);
      if(ship.engaged){
        assert.equal(ship.bay,letter);
        visited.add(ship.phase);
        if(ship.phase==='circuit')assert.ok(Math.abs(Math.hypot(ship.position.x,ship.position.z)-425)<.001);
      }
    }
    assert.equal(guide.done,true,letter+' '+guide.error+' at '+visitor.place);
    assert.deepEqual([...visited],['sit','ready','depart','circuit','dock','stand']);
    assert.equal(visitor.place,'Launch bay'+(letter==='A'?'':' '+letter));
    fleet.forEach(parked);
  }
});
test('empty bay wells have no phantom cockpit or launch controls',()=>{
  for(const {letter} of landings.filter(a=>!fleet.some(rig=>rig.station===a))){
    visitor.jump(stops.findIndex(s=>s.name==='Launch bay '+letter));
    assert.ok(!visitor.context().includes('pilot'));
    visitor.use();assert.equal(ship.engaged,false);
  }
});
