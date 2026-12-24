import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {interior} from '../src/interior.js';
import {guidedWalk} from '../src/tour.js';
import {walker,stops} from '../src/walk.js';
import {station} from '../src/station.js';
import {floorGrid} from '../src/map.js';
import {navigation} from '../src/navigation.js';
import {arc,locate,deck,stations,home,paneCenters,choices,doorX} from '../src/ring-layout.js';

const geo=interior(),model=station();
test('sealed transit car hides the shaft and clears the landing plane in motion',()=>{
  const {express}=geo.network;
  const cab=express.body;
  express.draw(stations[1].center,1,0);
  geo.root.updateMatrixWorld(true);
  const inverse=cab.matrixWorld.clone().invert(),ray=new T.Raycaster();
  ray.far=4.8;
  const eye=new T.Vector3(),dir=new T.Vector3();
  for(const x of [-.78,0,.78])for(const z of [-.68,0,.84]){
    eye.set(x,1.64,z).applyMatrix4(cab.matrixWorld);
    for(let az=0;az<360;az+=4)for(let el=-87;el<=87;el+=6){
      const a=az*Math.PI/180,b=el*Math.PI/180;
      dir.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
      ray.set(eye,dir.transformDirection(cab.matrixWorld));
      assert.ok(ray.intersectObject(cab,true).length,'car seam at '+[x,z,az,el]);
    }
  }
  const bounds=new T.Box3();
  cab.traverse(o=>{
    if(!o.isMesh)return;
    const pose=inverse.clone().multiply(o.matrixWorld);
    bounds.union(new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(pose));
  });
  assert.ok(bounds.max.z<=1.42001,'car crosses landing at '+bounds.max.z);
  const rim=geo.network.root.getObjectByName('Core transit landing');
  rim.traverse(o=>{
    if(!o.isMesh)return;
    const pose=inverse.clone().multiply(o.matrixWorld);
    const bb=new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(pose);
    assert.ok(bb.min.z>=bounds.max.z-.00001,'sill projects into shaft '+bb.min.z);
  });
  express.draw(stations[0].center,0,0);
  geo.root.updateMatrixWorld(true);
});

model.updateMatrixWorld(true);
const w=walker(geo),keys=new Set();
w.resize(1280,800);
function walk(target,limit=8000){
  for(let i=0;i<limit;i++){
    if(Math.hypot(w.point[0]-target[0],w.point[1]-target[1])<0.008)return;
    w.update(keys,0.06,target);
  }
  assert.fail('Did not reach '+target+' from '+w.point);
}
function operate(slot=0){
  w.use(slot);
  assert.ok(w.moving,'No motion in '+w.place);
  let previous=0;
  for(let i=0;i<4200;i++){
    const eye=w.camera.position.clone();
    w.update(keys,1/60);
    assert.ok(eye.distanceTo(w.camera.position)<0.97,'Discontinuous lift ride');
    if(w.progress!==null){
      assert.ok(w.progress>=previous);
      previous=w.progress;
    }
    if(!w.moving)return;
  }
  assert.fail('Lift timed out');
}
function aim(target){
  const f=w.camera.getWorldDirection(new T.Vector3());
  const d=target.clone().sub(w.camera.position).normalize();
  const old=Math.atan2(-f.x,-f.z),yaw=Math.atan2(-d.x,-d.z);
  w.turn((old-yaw)/2.12,(Math.asin(f.y)-Math.asin(d.y))/2.12);
}
function click(s,u,d,h){
  const [x,z]=locate(s.world,u,d);
  aim(new T.Vector3(x,s.world.y+deck+h,z));
  return w.panelHit(0.5,0.5);
}

test('every ring bookmark and lift is connected by the same public floor',()=>{
  const grid=floorGrid(4,geo.walls[4]);
  assert.equal(grid.leak,false);
  for(const stop of stops.filter(s=>s.level===4)){
    assert.equal(grid.cells[grid.index(stop.point)],2,stop.name);
  }
  for(const s of stations.slice(1))assert.equal(grid.cells[grid.index(locate(s,0,-1.17))],2);
  w.jump(13);
  walk([272,0]);
  walk([652,0]);
  walk([doorX-1.27,0]);
  assert.equal(w.place,'Docking lock');
  for(let i=0;i<70;i++)w.update(keys,0.06,[doorX+22,0]);
  assert.ok(w.point[0]<doorX&&w.point[0]>doorX-1.28);
  walk([652,0]);walk([652,-11.84]);
  assert.equal(w.place,'Passenger lounge');
});

test('call on the second airlock panel, board, ride and operate every pair of landings',()=>{
  w.jump(12);
  const first=stations[0];
  for(let i=0;i<80;i++)w.update(keys,0.055,locate(first,0,-1));
  assert.equal(w.context(),'Call ring lift');
  walk(locate(first,0,1.62));
  assert.equal(click(first,1.128,0.221,1.452),true);
  operate();
  walk(locate(first,0,-1.11));
  let from=0;
  for(const to of [2,1,3,0,1,2,3,1,0,3,2,0]){
    const slot=choices[from].indexOf(to);
    const label=[w.context().replace(/^Ride to /,''),w.alternate,w.third][slot];
    assert.equal(label,stations[to].name);
    assert.equal(click(stations[from],0,-2.49,1.81-to*0.265),[true,'alternate','third'][slot]);
    operate(slot);
    assert.equal(w.floor,stations[to].level);
    const [x,z]=locate(stations[to],0,-1.11);
    assert.ok(Math.hypot(w.point[0]-x,w.point[1]-z)<0.009);
    from=to;
  }
  walk(locate(first,0,1.67));
  assert.equal(w.place,'Second airlock');
});
test('the habitat curve, sliding entrance and hull viewports line up',()=>{
  w.jump(14);
  for(let i=1;i<=20;i++)walk(arc(i));
  walk(locate(home,0,11.74));
  assert.equal(w.place,'Crew quarters');
  const axis=new T.Vector3(Math.sin(home.angle),0,Math.cos(home.angle));
  geo.root.updateMatrixWorld(true);
  for(const cx of paneCenters){
    const [x,z]=locate(home,cx,10);
    const ray=new T.Raycaster(new T.Vector3(x,deck+1.64,z),axis,0,535);
    const hits=ray.intersectObjects([model,geo.root],true);
    assert.equal(hits[0].object.material.name,'Habitat pressure glass');
    assert.ok(Math.abs(hits[0].distance-5.003)<0.003);
    const firstOpaque=hits.find(h=>!h.object.material.transparent);
    assert.ok(firstOpaque.distance>300&&firstOpaque.distance<470);
    assert.match(firstOpaque.object.name,/Docking ring/);
  }
  const nav=navigation(model);
  nav.nearRings(w.point);
  assert.equal(nav.flying,true);
  assert.equal(nav.pick(0,0).object.material.name,'Habitat pressure glass');
  walk(arc(20));
  for(let i=19;i>=0;i--)walk(arc(i));
  walk([272,1.31]);
  assert.equal(w.context(),'Call ring lift');
  operate();
  walk([272,3.53]);
  assert.equal(w.context(),'Ride to Docking');
});

test('guided transfer uses the same doors, curves and cabins from either initial lift position',()=>{
  for(const dt of [1/24,0.075]){
    const route=guidedWalk(w,'rings'),visited=new Set();
    for(let tick=0;tick<280/dt&&!route.done&&!route.error;tick++){
      route.tick(dt);visited.add(w.place);
    }
    assert.equal(route.error,'');
    assert.ok(route.done,'failed to reach the bay at step '+route.step);
    for(const place of ['Second airlock','Ring transit','Passenger lounge','Habitat Ring','Crew quarters']){
      assert.ok(visited.has(place),'missed '+place);
    }
  }
});
