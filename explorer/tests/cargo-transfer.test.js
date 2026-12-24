import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Vector3,Triangle} from 'three';
import {cargoStations,cargoStarts,cargoRoute,inwardPads,padAt} from '../src/cargo-transport-plan.js';
import {arc,locate,relative,ringLevel} from '../src/ring-layout.js';
import {dockingRadius} from '../src/ring-plan.js';
import {workingRooms} from '../src/freight-plan.js';
import {secondaryPorts,padBranch} from '../src/port-layout.js';
import {interior} from '../src/interior.js';
import {walker,stops} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';

const g=interior(),w=walker(g),deck=g.network.cargoPads.area;
g.root.updateMatrixWorld(true);
const at=(s,p)=>locate(s.pose,...p);
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const fast=new Set(['ShiftLeft']);
function reach(p){
  const limit=Math.ceil(distance(p,w.point)/.14)+14;
  for(let i=0;i<limit&&distance(p,w.point)>.01;i++)w.update(fast,.066,p);
  assert.ok(distance(p,w.point)<.012,w.place+' blocked at '+w.point+' on way to '+p);
  assert.equal(w.floor,ringLevel);
}

test('six pads face freight bays, nine branch off separate auxiliary passages, all clear the existing stores',()=>{
  assert.equal(cargoStations.length,15);assert.equal(inwardPads.length,6);
  assert.equal(new Set(cargoStations.map(s=>s.id)).size,15);
  assert.deepEqual(cargoStations.filter(s=>s.port).map(s=>s.port),secondaryPorts);
  const corners=s=>[-s.halfWidth,s.halfWidth].flatMap(x=>[0,s.depth].map(d=>at(s,[x,d])));
  const clear=(s,t)=>{
    const p=corners(t).map(q=>relative(s.pose,q));
    return p.every(([u])=>u< -s.halfWidth)||p.every(([u])=>u>s.halfWidth)||
      p.every(([,d])=>d<0)||p.every(([,d])=>d>s.depth);
  };
  const all=[...workingRooms,...cargoStations];
  for(const s of cargoStations){
    for(const o of all)if(o!==s)assert.ok(clear(s,o)||clear(o,s),s.id+' overlaps '+o.id);
    const room=deck.getObjectByName(s.id);
    assert.ok(room);
    assert.equal(room.children[0].geometry,deck.children[0].children[0].geometry);
    const corridor=s.port?locate(s.port,padBranch(s.port),0):arc(s.theta,dockingRadius);
    assert.ok(distance(at(s,[0,-2.4-(s.setback||0)]),corridor)<.00001);
    if(!s.port)assert.ok(workingRooms.some(other=>other.kind==='freight'&&Math.abs(s.theta-other.theta)<1e-6));
  }
});

test('walk every deck and console, return through every lined opening and keep the secondary locks reachable',()=>{
  for(const [i,s] of cargoStations.entries()){
    w.jump(stops.indexOf(cargoStarts[i+1]));assert.equal(w.place,s.id);
    const start=-2.40-(s.setback||0);
    reach(at(s,[0,start]));
    for(const p of cargoRoute.path){
      reach(at(s,p));
      if(p[1]>0)assert.equal(padAt(w.point),s);
    }
    reach(at(s,[0,start]));
    for(const side of [-1.25,1.25]){
      reach(at(s,[side,start]));reach(at(s,[side,1.58]));reach(at(s,[side,start]));
    }
    reach(at(s,[0,start]));
    if(s.port){
      reach(arc(s.theta,s.port.end-6.50));assert.equal(w.place,'Auxiliary lock');
      reach(arc(s.theta,dockingRadius));
    }else{
      reach(at(s,[0,-6.55]));assert.match(w.place,/^Freight /);
      reach(at(s,[0,-2.4]));
    }
  }
});

test('no curved auxiliary collar intersects the cargo room or its full 2.9 m approach',()=>{
  const xf=new Matrix4(),inverse=new Matrix4(),tri=new Triangle(),bounds=new Box3();
  const volume=new Box3(new Vector3(-5.77,.01,.01),new Vector3(5.77,4.50,13.66));
  const link=new Box3(new Vector3(-1.45,.03,-4.23),new Vector3(1.45,2.765,.10));
  for(const s of cargoStations.filter(r=>r.port)){
    inverse.copy(deck.getObjectByName(s.id).matrixWorld).invert();
    g.network.root.getObjectByName(s.port.label).traverse(o=>{
      if(!o.isMesh)return;
      const geo=o.geometry,positions=geo.attributes.position;
      xf.multiplyMatrices(inverse,o.matrixWorld);
      if(!geo.boundingBox)geo.computeBoundingBox();
      bounds.copy(geo.boundingBox).applyMatrix4(xf);
      if(!bounds.intersectsBox(volume)&&!bounds.intersectsBox(link))return;
      const read=(p,i)=>p.fromBufferAttribute(positions,geo.index?geo.index.getX(i):i).applyMatrix4(xf);
      const count=geo.index?.count??positions.count;
      for(let i=0;i<count;i+=3){
        read(tri.a,i);read(tri.b,i+1);read(tri.c,i+2);
        assert.ok(!volume.intersectsTriangle(tri)&&!link.intersectsTriangle(tri),s.id+' at '+o.name);
      }
    });
  }
});

test('the transfer walk visits the opposing cargo hall and the auxiliary branch before its lock',()=>{
  const route=guidedWalk(w,'transporter'),visited=new Set();
  let time=0,distanceWalked=0;
  while(time<250&&!route.done&&!route.error){
    const a=w.point,dt=[.016,.039,.05,.072][route.step%4];
    route.tick(dt);time+=dt;
    const d=distance(a,w.point);assert.ok(d<=3.451*dt+.002);
    distanceWalked+=d;visited.add(w.place);assert.equal(w.floor,ringLevel);
  }
  assert.equal(route.error,'');assert.ok(route.done);
  for(const place of ['Docking transporter 01','Docking transporter 02','Auxiliary berth','Auxiliary lock'])assert.ok(visited.has(place));
  assert.equal(w.place,'Auxiliary lock');
  assert.ok(Math.abs(distanceWalked-455.23)<.28);
});
