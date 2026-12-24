import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {bayCenters,bayEdges,bayFront,frontHalf} from '../src/five-bay.js';
import {finishes} from '../src/interior-finishes.js';
import {group} from '../src/parts.js';
import {buildStages} from '../src/station.js';
import {frame} from '../src/transport.js';
import {wardroomApertures,wardroomWindows} from '../src/wardroom-windows.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const near=(a,b,d=.00006)=>assert.ok(Math.abs(a-b)<d,a+' != '+b);
const m=finishes();
const room=group('Stage 4 Wardroom pane test');
const deck=wardroomApertures[0].deck;
room.position.set(Math.sin(frame.angle)*frame.radius,deck,Math.cos(frame.angle)*frame.radius);
room.rotation.y=frame.angle;
const wall=wardroomWindows(room,m);
room.updateMatrixWorld(true);
const core=buildStages().next().value.root.getObjectByName('Promenade and upper core');
core.updateMatrixWorld(true);
const windows=core.getObjectByName('Wardroom windows');
const points=(mesh,i)=>V().fromBufferAttribute(mesh.geometry.attributes.position,i);
const named=name=>wall.children.filter(o=>o.name===name);

test('the five opaque segments close exactly at the shared Stage 4 wall seams',()=>{
  assert.deepEqual(wardroomApertures.map(p=>p.cx),bayCenters);
  const shell=named('Five-port structural bulkhead');
  assert.equal(shell.length,5);
  for(const [i,o] of shell.entries()){
    o.geometry.computeBoundingBox();
    near(o.geometry.boundingBox.min.x,bayEdges[i]);
    near(o.geometry.boundingBox.max.x,bayEdges[i+1]);
    const p=o.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      const d=p.getZ(j)-bayFront(p.getX(j));
      assert.ok(d>-.00007&&d<.18407,'bulkhead escapes its straight facet');
    }
  }
  for(const o of wall.children){
    const p=o.geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      assert.ok(Math.abs(p.getX(j))<=frontHalf+.00003,o.name+' escapes the end return');
      assert.ok(p.getZ(j)-bayFront(p.getX(j))>=-.21503,o.name+' projects into the room past the allowance');
    }
  }
});

test('all five throat seats join the outer rims and the actual faceted pressure panes',()=>{
  const throats=named('Continuous pressure viewport throat');
  const seals=named('Pressure-seal recess at the outer rim'),lips=named('Exterior viewport lip');
  const glass=Array.from({length:windows.geometry.attributes.position.count},(_,i)=>points(windows,i).applyMatrix4(windows.matrixWorld));
  for(const [i,cx] of bayCenters.entries()){
    const {count,cy}=wardroomApertures[i];
    const t=throats[i],s=seals[i],r=lips[i],n=r.geometry.attributes.position.count/2;
    const tp=t.geometry.attributes.position.count;
    for(let j=0;j<n;j++){
      assert.ok(points(t,tp-n+j).distanceTo(points(s,j))<.000001);
      assert.ok(points(s,n+j).distanceTo(points(r,j))<.000001);
    }
    for(let j=0;j<count;j++){
      const a=j*2*Math.PI/count,front=points(t,j);
      near(front.x,cx+1.20*Math.cos(a));
      near(front.y,cy+1.20*Math.sin(a));
      near(front.z,bayFront(front.x));
      const edge=points(r,j).applyMatrix4(r.matrixWorld);
      assert.ok(glass.some(p=>p.distanceToSquared(edge)<1e-8));
    }
  }
  assert.ok(windows.material.transparent&&windows.material.opacity<.2&&!windows.material.depthWrite);
});

test('real shell and lining leave two-way sightlines and opaque webs between all panes',()=>{
  const ray=new Raycaster();
  const world=(...x)=>V(...x).applyMatrix4(room.matrixWorld);
  function across(x,y,start,end){
    const p=world(x,y,start),q=world(x,y,end);
    ray.set(p,q.sub(p).normalize());
    ray.far=Math.abs(end-start);
  }
  for(const {cx,cy} of wardroomApertures){
    for(let i=0;i<24;i++){
      const t=i*Math.PI/12,x=cx+1.181*Math.cos(t),y=cy+1.181*Math.sin(t);
      for(const [a,b] of [[28.78,32],[32,28.78]]){
        across(x,y,a,b);
        const hit=ray.intersectObject(core);
        assert.ok(hit.length&&hit.every(p=>p.object===windows),'pane cutoff at '+[x,y,a]);
        assert.equal(ray.intersectObject(wall).length,0,'throat collision at '+[x,y,a]);
      }
    }
  }
  for(const x of bayEdges.slice(1,-1))for(const z of [-.14,0,.14]){
    across(x+z,1.75,28.76,32);
    assert.ok(ray.intersectObject(wall).length,'open bulkhead seam '+[x,z]);
    const exterior=ray.intersectObject(core);
    assert.ok(exterior.length&&exterior.every(p=>p.object!==windows),'window cut reaches seam '+[x,z]);
  }
});
