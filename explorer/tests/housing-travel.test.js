import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {midLines,midFloors} from '../src/midcore-plan.js';
import {floors,housingLines} from '../src/housing-plan.js';
import {interior} from '../src/interior.js';
import {deck,locate,relative,ringLevel} from '../src/ring-layout.js';
import {stops,walker} from '../src/walk.js';

const geo=interior(),visitor=walker(geo);
visitor.resize(1440,900);
const idle=new Set(),forward=new Set(['KeyW']);
const eyeHeight=1.64,approach=1.75,cabinDepth=-1.12,offset=.11,dt=1/20;
const buttons=[true,'alternate','third','fourth'];
// A closed walk covers each ordered pair once and starts on the transfer deck.
const order=[0,1,0,2,0,3,0,4,1,2,1,3,1,4,2,3,2,4,3,4,0];

function worldPoint(stop,u,d,h=eyeHeight){
  const [x,z]=locate(stop,u,d);
  return new Vector3(x,stop.world.y+deck+h,z);
}

function aim(target){
  const prior=visitor.camera.getWorldDirection(new Vector3());
  const next=target.clone().sub(visitor.camera.position).normalize();
  const yaw=v=>Math.atan2(-v.x,-v.z);
  visitor.turn((yaw(prior)-yaw(next))/2.12,(Math.asin(prior.y)-Math.asin(next.y))/2.12);
}

function standing(stop,u,d){
  assert.equal(visitor.floor,stop.level,stop.name+' navigation floor');
  assert.ok(visitor.camera.position.distanceTo(worldPoint(stop,u,d))<.006,
    stop.name+' eye does not match landing at '+[u,d]+' · '+visitor.camera.position.toArray());
}

function walk(stop,u,d){
  const target=worldPoint(stop,u,d);
  aim(target);
  const seconds=target.distanceTo(visitor.camera.position)/1.68;
  const frames=Math.max(1,Math.ceil(seconds/dt));
  for(let i=0;i<frames;i++)visitor.update(forward,seconds/frames);
  standing(stop,u,d);
}

function click(target){
  const p=target.clone().project(visitor.camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,'Painted button is off screen');
  return visitor.panelHit((p.x+1)/2,(1-p.y)/2);
}

function glasses(stop){
  const button=worldPoint(stop,1.128,.205,1.405);
  aim(worldPoint(stop,0,.205,1.405));
  assert.equal(click(worldPoint(stop,0,.08,1.405)),false,stop.name+' shutter accepted a call');
  assert.equal(click(button),true,stop.name+' painted call glass is unreachable');
}

function run(car,from,to,action,rider){
  const label=car.line.name+' '+from.name+' → '+to.name;
  const currentFloor=visitor.floor,eye=visitor.camera.position.clone(),previous=eye.clone();
  const look=visitor.camera.quaternion.clone(),heading=visitor.heading,tilt=visitor.tilt;
  const deadline=car.line.route(from.index,to.index,rider).legs
    .reduce((t,leg)=>t+leg.duration,2.5);
  const speed=car.line.route(from.index,to.index,rider).legs
    .reduce((v,leg)=>Math.max(v,1.5*leg.length/leg.duration),0);
  const expected=new Vector3();
  visitor.use(action);
  assert.equal(visitor.context(),rider?'Traveling to '+to.name:'Calling '+car.line.name.toLowerCase(),
    label+' did not start');
  let progress=0,arrived=false;
  for(let i=0;i*dt<deadline&&visitor.moving;i++){
    visitor.update(idle,dt);
    const body=car.body.position;
    const aligned=Math.abs(body.y-to.center.y)<1e-6;
    assert.ok(Math.abs(car.body.rotation.y-to.world.angle)<1e-8,label+' cabin rotated out of its shaft');
    assert.ok(Math.abs(body.x-to.center.x)<1e-6&&Math.abs(body.z-to.center.z)<1e-6,label+' car left its shaft');
    if(Math.abs(body.y-from.center.y)>1e-6){
      assert.ok(car.landings[from.index].doors.every(o=>Math.abs(o.position.x)<.401),
        label+' departed with landing doors open');
    }
    if(!aligned)assert.ok(car.landings[to.index].doors.every(o=>Math.abs(o.position.x)<.401),
      label+' opened a landing before the floor aligned');
    if(rider){
      if(visitor.floor===to.level){
        assert.ok(aligned,label+' navigation floor changed between landings');
        arrived=true;
      }
      assert.equal(visitor.floor,arrived?to.level:from.level,label+' navigation floor sequence');
      const [x,z]=locate({x:body.x,z:body.z,angle:car.body.rotation.y},offset,cabinDepth+1.42);
      assert.ok(visitor.camera.position.distanceTo(expected.set(x,body.y+deck+eyeHeight,z))<.006,
        label+' viewpoint drifted away from the cabin');
      assert.ok(visitor.camera.position.distanceTo(previous)<=speed*dt+.006,label+' viewpoint jumped');
      previous.copy(visitor.camera.position);
    }else{
      assert.equal(visitor.floor,currentFloor,label+' empty call changed the visitor floor');
      assert.ok(visitor.camera.position.distanceTo(eye)<1e-7,label+' empty call moved the visitor');
    }
    assert.ok(Math.abs(visitor.camera.quaternion.dot(look))>1-1e-10&&
      Math.abs(visitor.heading-heading)<1e-8&&Math.abs(visitor.tilt-tilt)<1e-8,label+' lost the visitor’s look direction');
    if(visitor.progress!==null){
      assert.ok(visitor.progress>=progress&&visitor.progress<=100,label+' progress regressed');
      progress=visitor.progress;
    }
  }
  assert.equal(visitor.moving,false,label+' did not finish');
  if(rider)assert.ok(arrived&&progress===100,label+' failed to report arrival');
  assert.ok(car.landings[to.index].doors.every(o=>Math.abs(o.position.x)>1.24),label+' doors did not open fully');
}

function ride(car,from,to){
  walk(from,offset,cabinDepth);
  assert.equal(visitor.place,car.line.name);
  const choices=car.line.choices[from.index];
  assert.deepEqual([visitor.context(),visitor.alternate,visitor.third,visitor.fourth],
    choices.map((index,i)=>(i?'':'Ride to ')+car.line.stops[index].name));
  const destination=stop=>{
    const label=car.body.getObjectByName('Destination '+stop.name);
    assert.ok(label,'No physical row for '+stop.name);
    return car.body.localToWorld(new Vector3(-.57,label.position.y,-1.062));
  };
  aim(worldPoint(from,0,-2.49,1.41));
  assert.equal(click(destination(from)),false,from.name+' accepted its own panel row');
  const hit=click(destination(to));
  const slot=choices.indexOf(to.index);
  assert.equal(hit,buttons[slot],car.line.name+' '+from.name+' panel for '+to.name);
  run(car,from,to,buttons.indexOf(hit),true);
  standing(to,offset,cabinDepth);
  walk(to,0,2.16);
  assert.equal(visitor.context(),'');
}

for(const line of [...housingLines,...midLines]){
  test(line.name+' supports all twenty directed rides through physical controls',()=>{
    const car=[...geo.network.housing.cars,...geo.network.midcore.cars].find(c=>c.line.id===line.id);
    const entry=stops.findIndex(s=>s.name===line.name),transfer=line.stops[0];
    assert.ok(car,'Car missing from interior');
    assert.ok(entry>=0,'Missing official transfer entry for '+line.name);
    assert.equal(transfer.level,ringLevel);
    visitor.jump(entry);
    standing(transfer,0,approach);
    assert.equal(visitor.context(),line.call);
    glasses(transfer);
    run(car,transfer,transfer,0,false);
    const visited=new Set(),support=new Set(),down=new Vector3(0,-1,0);
    for(let i=1;i<order.length;i++){
      const from=line.stops[order[i-1]],to=line.stops[order[i]];
      ride(car,from,to);
      if(!support.has(to.index)){
        const datum=[...floors,...midFloors].find(f=>f.level===to.level);
        assert.ok(Math.abs(datum.y+eyeHeight-visitor.camera.position.y)<.006,'Deck elevation mismatch');
        geo.root.updateMatrixWorld(true);
        const foot=visitor.camera.position.clone().add(new Vector3(0,.04-eyeHeight,0));
        assert.ok(new Raycaster(foot,down,0,.09).intersectObject(geo.root,true).length,
          line.name+' '+to.name+' missing physical floor outside the landing');
        support.add(to.index);
      }
      visited.add(from.index+' → '+to.index);
    }
    assert.equal(visited.size,20);

    const away=line.stops[1];
    ride(car,transfer,away);
    visitor.jump(entry);
    aim(worldPoint(transfer,0,cabinDepth));
    for(let i=0;i<40;i++)visitor.update(forward,dt);
    const [,distance]=relative(transfer,visitor.point);
    assert.ok(distance>.29&&distance<.42,line.name+' closed threshold let the visitor through');
    walk(transfer,0,approach);
    glasses(transfer);
    run(car,away,transfer,0,false);
    assert.equal(visitor.context(),'Enter turbolift');
    walk(transfer,offset,cabinDepth);
    assert.equal(visitor.place,line.name);
  });
}
