import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {deck,locate,relative} from '../src/ring-layout.js';
import {frame} from '../src/transport.js';
import {crownFloors,crownLine} from '../src/upper-plan.js';
import {stops,walker} from '../src/walk.js';

const eyeHeight=1.64,approach=1.75,offset=.23,depth=-1.09,dt=1/20;
const idle=new Set(),forward=new Set(['KeyW']);
const choice=[true,'alternate','third','fourth'];
// Traverse each directed pair exactly once, returning to the Level 2 landing.
const circuit=[0,1,0,2,0,3,0,4,1,2,1,3,1,4,2,3,2,4,3,4,0];

function world(stop,u,d,h=eyeHeight){
  const [x,z]=locate(stop.world,u,d);
  return new Vector3(x,stop.world.y+deck+h,z);
}

function close(a,b,label){
  assert.ok(Math.abs(a-b)<.006,label+' expected '+b+' got '+a);
}

function navAt(w,stop,u,d){
  const floor=crownFloors[stop.index];
  assert.equal(w.floor,floor.level);
  const [x,z]=w.point;
  close(x,u,'Lateral navigation offset');
  close(z,6.04+d-(floor.number>=5?frame.radius:0),'Navigation origin');
}

function standing(w,stop,u,d){
  navAt(w,stop,u,d);
  const [x,z]=locate({x:0,z:0,angle:frame.angle},u,6.04+d);
  const expected=new Vector3(x,crownFloors[stop.index].y+eyeHeight,z);
  assert.ok(w.camera.position.distanceTo(expected)<.006,stop.name+' station-space landing at '+[u,d]+
    ' expected '+expected.toArray()+' got '+w.camera.position.toArray());
}

function aim(w,target){
  const old=w.camera.getWorldDirection(new Vector3());
  const next=target.clone().sub(w.camera.position).normalize();
  const yaw=v=>Math.atan2(-v.x,-v.z);
  w.turn((yaw(old)-yaw(next))/2.12,(Math.asin(old.y)-Math.asin(next.y))/2.12);
}

function walkTo(w,stop,u,d){
  const target=world(stop,u,d);
  const seconds=w.camera.position.distanceTo(target)/1.68;
  aim(w,target);
  const frames=Math.max(1,Math.ceil(seconds/dt));
  for(let i=0;i<frames;i++)w.update(forward,seconds/frames);
  standing(w,stop,u,d);
}

function pick(w,target){
  const p=target.clone().project(w.camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,'Physical panel is off screen');
  return w.panelHit((p.x+1)/2,(1-p.y)/2);
}

function callPanel(w,stop){
  aim(w,world(stop,0,.205,1.405));
  assert.equal(w.context(),'Call lift c');
  assert.equal(pick(w,world(stop,0,.08,1.405)),false,'Closed door should not select a call action');
  for(const sign of [-1,1]){
    assert.equal(pick(w,world(stop,1.128*sign,.205,1.405)),true,'Could not select painted call glass');
  }
}

function run(w,car,from,to,slot,rider){
  const tag=from.name+' → '+to.name;
  const initial=w.camera.position.clone(),previous=initial.clone();
  const {legs}=crownLine.route(from.index,to.index,rider);
  const deadline=legs.reduce((s,l)=>s+l.duration,2.7);
  const speed=legs.reduce((s,l)=>Math.max(s,1.5*l.length/l.duration),0);
  const body=new Vector3(),center=new Vector3();
  let look=w.camera.quaternion.clone(),heading=w.heading,tilt=w.tilt,progress=0,turned=false,arrived=false;
  w.use(slot);
  assert.equal(w.context(),rider?'Traveling to '+to.name:'Calling lift c');
  for(let i=0;i*dt<deadline&&w.moving;i++){
    w.update(idle,dt);
    car.body.getWorldPosition(body);
    const aligned=Math.abs(body.y-crownFloors[to.index].y)<1e-5;
    assert.ok(Math.abs(car.body.rotation.y-frame.angle)<1e-8,tag+' shaft rotation changed');
    assert.ok(Math.hypot(body.x-from.center.x,body.z-from.center.z)<.00001,tag+' cabin left the shaft axis');
    if(!aligned)assert.ok(car.landings[to.index].doors.every(o=>Math.abs(o.position.x)<.401),
      tag+' destination door opened before alignment');
    if(Math.abs(body.y-crownFloors[from.index].y)>1e-5){
      assert.ok(car.landings[from.index].doors.every(o=>Math.abs(o.position.x)<.401),
        tag+' origin door stayed open after departure');
    }
    if(rider){
      if(w.floor===to.level){
        assert.ok(aligned,tag+' floor changed between landings');
        arrived=true;
      }
      navAt(w,arrived?to:from,offset,depth);
      center.set(initial.x,body.y+eyeHeight,initial.z);
      assert.ok(w.camera.position.distanceTo(center)<.006,tag+' camera shifted sideways at a frame boundary');
      assert.ok(w.camera.position.distanceTo(previous)<=speed*dt+.006,tag+' camera jumped');
      previous.copy(w.camera.position);
      if(!turned&&w.progress>35&&w.progress<65){
        w.turn(.103,-.122);
        assert.ok(Math.abs(w.camera.quaternion.dot(look))<.999,tag+' mid-trip look input did not apply');
        look=w.camera.quaternion.clone();heading=w.heading;tilt=w.tilt;turned=true;
      }
    }else{
      navAt(w,to,0,approach);
      assert.ok(w.camera.position.distanceTo(initial)<1e-7,tag+' empty call moved its caller');
    }
    assert.ok(Math.abs(w.camera.quaternion.dot(look))>1-1e-10&&Math.abs(w.heading-heading)<1e-8&&
      Math.abs(w.tilt-tilt)<1e-8,tag+' changed world view or local heading at the coordinate-frame handoff');
    if(w.progress!==null){
      assert.ok(w.progress>=progress&&w.progress<=100,tag+' invalid progress');
      progress=w.progress;
    }
  }
  assert.equal(w.moving,false,tag+' timed out');
  if(rider)assert.ok(arrived&&turned&&progress===100,tag+' failed to finish a complete passenger trip');
  assert.ok(car.landings[to.index].doors.every(o=>Math.abs(o.position.x)>1.24),tag+' did not open at its destination');
}

function ride(w,car,from,to){
  walkTo(w,from,offset,depth);
  assert.equal(w.place,'Lift C');
  const offered=crownLine.choices[from.index];
  assert.deepEqual([w.context(),w.alternate,w.third,w.fourth],
    offered.map((index,i)=>(i?'':'Ride to ')+crownLine.stops[index].name));
  const paint=stop=>{
    const marker=car.body.getObjectByName('Destination '+stop.name);
    assert.ok(marker,'No physical control row for '+stop.name);
    return car.body.localToWorld(new Vector3(-.57,marker.position.y,-1.062));
  };
  aim(w,world(from,0,-2.49,1.41));
  assert.equal(pick(w,paint(from)),false,'Current floor should not select itself');
  const hit=pick(w,paint(to));
  assert.equal(hit,choice[offered.indexOf(to.index)],from.name+' physical control for '+to.name);
  run(w,car,from,to,choice.indexOf(hit),true);
  standing(w,to,offset,depth);
  walkTo(w,to,0,2.29);
  assert.equal(w.context(),'');
  return hit;
}

test('Lift C keeps the rider and view continuous across all twenty directed trips',()=>{
  const geo=interior(),w=walker(geo),car=geo.network.upper.car;
  w.resize(1440,900);
  assert.equal(car.line,crownLine);
  const entry=stops.findIndex(s=>s.name==='Lift C');
  assert.ok(entry>=0,'Missing the Level 2 entry for Lift C');
  const start=crownLine.stops[0];
  w.jump(entry);
  standing(w,start,0,approach);
  callPanel(w,start);
  run(w,car,start,start,0,false);

  const visited=new Set(),support=new Set(),slots=new Set();
  for(let i=1;i<circuit.length;i++){
    const from=crownLine.stops[circuit[i-1]],to=crownLine.stops[circuit[i]];
    slots.add(ride(w,car,from,to));
    visited.add(from.index+' → '+to.index);
    if(!support.has(to.index)){
      geo.root.updateMatrixWorld(true);
      const foot=w.camera.position.clone().add(new Vector3(0,.04-eyeHeight,0));
      const ray=new Raycaster(foot,new Vector3(0,-1,0),0,.09);
      assert.ok(ray.intersectObject(geo.root,true).length,to.name+' has no physical landing floor');
      support.add(to.index);
    }
  }
  assert.equal(visited.size,20);
  assert.equal(support.size,5);
  assert.equal(slots.size,4);

  const away=crownLine.stops[4];
  ride(w,car,start,away);
  w.jump(entry);
  aim(w,world(start,0,depth));
  for(let i=0;i<40;i++)w.update(forward,dt);
  const [,d]=relative(start,w.point);
  assert.ok(d>.29&&d<.42,'Closed threshold allowed entry while Lift C was away');
  walkTo(w,start,0,approach);
  callPanel(w,start);
  run(w,car,away,start,0,false);
  assert.equal(w.context(),'Enter turbolift');
  walkTo(w,start,offset,depth);
  assert.equal(w.place,'Lift C');
});
