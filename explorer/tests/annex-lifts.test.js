import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {deck,locate} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {annexFloors,annexLines} from '../src/annex-lifts.js';
import {indexStructure} from './clear-volumes.js';
import {stops,walker} from '../src/walk.js';

const geo=interior(),hull=station();
const {cars}=geo.network.annex;
const levels=[33,4,25,35,36],heights=[21.98,.56,-25.60,-30.10,-34.60];
const bearings=[33.75,146.25,270];
const idle=new Set(),buttons=[true,'alternate','third','fourth'];
const eyeHeight=1.64,offset=.10,cabinDepth=-1.09,approach=1.72;

function localCabin(body,toShaft){
  const bounds=new Box3(),point=new Vector3();
  body.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const transform=toShaft.clone().multiply(mesh.matrixWorld);
    const {position}=mesh.geometry.attributes;
    for(let i=0;i<position.count;i++){
      bounds.expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(transform));
    }
  });
  assert.ok(!bounds.isEmpty(),body.name+' is missing closed cabin geometry');
  return bounds;
}

test('the three annex lift cabins clear actual interior and exterior triangles throughout their vertical runs',()=>{
  assert.equal(cars.length,3);
  const intersections=indexStructure(geo.root,hull);
  for(const [n,line] of annexLines.entries()){
    const car=cars.find(item=>item.line.id===line.id);
    assert.ok(car,'Missing '+line.name);
    assert.equal(line.id,26+n);
    assert.equal(line.theta,bearings[n]);
    assert.deepEqual(line.stops.map(s=>s.level),levels);
    for(const [i,stop] of line.stops.entries()){
      assert.ok(Math.abs(stop.center.y+deck-heights[i])<.00001);
      assert.ok(Math.abs(Math.hypot(stop.center.x,stop.center.z)-87.48)<.00001);
      assert.ok(Math.abs(Math.hypot(stop.world.x,stop.world.z)-86.06)<.00001);
    }
    const top=line.stops[0],bottom=line.stops.at(-1);
    for(const from of line.stops)for(const to of line.stops){
      if(from===to)continue;
      const {legs}=line.route(from.index,to.index,true);
      assert.equal(legs.length,1,'The full-shaft envelope expects a single vertical motion');
      const [{start,end,duration}]=legs;
      assert.deepEqual([start,end],[from.center,to.center]);
      assert.deepEqual([start.x,start.z,start.angle],[end.x,end.z,end.angle]);
      assert.ok(duration>0);
    }

    car.draw(top.center,top.index,0,null);
    geo.root.updateWorldMatrix(true,true);
    const shaft=new Matrix4().makeRotationY(top.center.angle);
    shaft.setPosition(top.center.x,top.center.y+deck,top.center.z);
    const box=localCabin(car.body,shaft.clone().invert());
    box.min.y-=top.center.y-bottom.center.y;
    // Leave out exact face contact where the stopped cabin meets a sill.
    box.expandByScalar(-.0002);
    const hits=intersections(shaft,box,[car.body]);
    assert.equal(hits.length,0,line.name+' crosses station geometry '+JSON.stringify(hits));
  }
});

function worldPoint(stop,u,d,h=eyeHeight){
  const [x,z]=locate(stop.world,u,d);
  return new Vector3(x,stop.world.y+deck+h,z);
}

function jump(w,stop){
  const index=stops.length;
  stops.push({name:'Annex lift test approach',level:stop.level,point:locate(stop,0,approach),yaw:stop.angle});
  try{w.jump(index);}finally{stops.pop();}
}

function walk(w,stop,u,d){
  const target=locate(stop,u,d);
  for(let i=0;i<385;i++){
    if(Math.hypot(w.point[0]-target[0],w.point[1]-target[1])<.005)break;
    w.update(idle,.055,target);
  }
  assert.ok(w.camera.position.distanceTo(worldPoint(stop,u,d))<.008,
    stop.name+' landing route blocked at '+w.point);
  assert.equal(w.floor,stop.level);
}

function click(w,stop,u,d,h){
  const target=worldPoint(stop,u,d,h);
  const old=w.camera.getWorldDirection(new Vector3());
  const dir=target.clone().sub(w.camera.position).normalize();
  w.turn((Math.atan2(-old.x,-old.z)-Math.atan2(-dir.x,-dir.z))/2.12,
    (Math.asin(old.y)-Math.asin(dir.y))/2.12);
  const p=target.project(w.camera);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,stop.name+' panel is off screen');
  return w.panelHit((p.x+1)/2,(1-p.y)/2);
}

function operate(w,car,from,to,slot,rider){
  const context=rider?'Traveling to '+to.name:'Calling '+car.line.name.toLowerCase();
  const eye=w.camera.position.clone(),old=new Vector3();
  w.use(slot);
  assert.ok(w.moving,car.line.name+' ignored the selected panel');
  assert.equal(w.context(),context);
  const direction=Math.sign(to.center.y-from.center.y);
  const destination=new Vector3(to.center.x,to.center.y,to.center.z);
  for(let i=0;i<480&&w.moving;i++){
    old.copy(w.camera.position);
    w.update(idle,.055);
    const aligned=car.body.position.distanceTo(destination)<.00001;
    if(!aligned)assert.ok(car.landings[to.index].doors.every(leaf=>Math.abs(leaf.position.x)<.401),
      to.name+' opened before cabin alignment');
    if(rider){
      if(w.floor===to.level)assert.ok(aligned,'The navigation floor changed early');
      assert.ok(w.camera.position.distanceTo(old)<.67,'Discontinuous lift movement');
      assert.ok((w.camera.position.y-old.y)*direction>=-.00001,'Lift reversed direction mid-route');
    }else assert.ok(w.camera.position.distanceTo(eye)<.00001,'An empty call moved the visitor');
  }
  assert.equal(w.moving,false,car.line.name+' timed out');
  assert.equal(w.floor,to.level);
}

function call(w,car,from,to){
  assert.equal(w.context(),car.line.call);
  assert.equal(click(w,to,1.128,.221,1.452),true,to.name+' call button missed');
  operate(w,car,from,to,0,false);
  assert.equal(w.context(),'Enter turbolift');
}

test('projected controls ride to all five landings and select all four destination slots',()=>{
  const w=walker(geo);
  w.resize(1360,900);
  for(const car of cars){
    const {line}=car,top=line.stops[0];
    jump(w,top);
    call(w,car,top,top);

    const slots=new Set();
    let from=top;
    for(const index of [1,3,2,4,2,0]){
      const to=line.stops[index];
      const slot=line.choices[from.index].indexOf(index);
      slots.add(slot);
      walk(w,from,offset,cabinDepth);
      const choices=[w.context().replace(/^Ride to /,''),w.alternate,w.third,w.fourth];
      assert.equal(choices[slot],to.name);
      const hit=click(w,from,-.57,-2.51,1.83-index*.205);
      assert.equal(hit,buttons[slot],from.name+' selected the wrong destination for '+to.name);
      operate(w,car,from,to,buttons.indexOf(hit),true);
      assert.ok(w.camera.position.distanceTo(worldPoint(to,offset,cabinDepth))<.008,
        to.name+' did not preserve the rider position');
      const {rim}=annexFloors[to.index];
      const beyond=to.level===25?approach:Math.max(approach,86.06-rim+.42);
      walk(w,to,0,beyond);
      if(beyond>approach)walk(w,to,0,approach);
      from=to;
    }
    assert.deepEqual([...slots].sort(),[0,1,2,3]);

    const bottom=line.stops.at(-1);
    jump(w,bottom);
    call(w,car,top,bottom);
    walk(w,bottom,offset,cabinDepth);
  }
});
