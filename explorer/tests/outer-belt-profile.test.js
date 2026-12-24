import {compactDraws} from './exterior-topology.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {beltPoint} from '../src/outer-belt-profile.js';
import {slopingBeltFixtures} from '../src/outer-belt-fixtures-data.js';
import {dockingFixtures} from '../src/docking-fixture-data.js';
import {fixtureLookup} from '../src/docking-fixture-finish.js';
import blenderFaces from './outer-belt-profile-samples.json' with {type:'json'};

const name='Docking ring / Titanium';
function station(options){
  const model=assembledStation(options);
  const mesh=model.getObjectByName(name);
  return {model,mesh,p:mesh.geometry.attributes.position,n:mesh.geometry.attributes.normal};
}
function nearbyTriangles(g){
  const {position:p}=g.attributes,ids=g.index.array;
  const triangles=[];
  for(let i=0;i<ids.length;i+=3){
    const vertices=Array.from(ids.slice(i,i+3),id=>new T.Vector3().fromBufferAttribute(p,id));
    if(vertices.some(v=>Math.hypot(v.x,v.z)<708||Math.abs(v.y)>11))continue;
    if(vertices.every(v=>v.y<5)||vertices.every(v=>v.y>10))continue;
    triangles.push(vertices);
  }
  return triangles;
}
function rayHit(triangles,ray){
  let nearest=null;
  for(const [a,b,c] of triangles){
    const p=ray.intersectTriangle(a,b,c,false,new T.Vector3());
    if(p&&(!nearest||p.distanceTo(ray.origin)<nearest.distanceTo(ray.origin)))nearest=p;
  }
  return nearest;
}

test('only the registered outer crest moves and all prior face and attribute inventories survive',()=>{
  const old=station({finishOuterBelt:false}),fresh=station();
  const mesh=fresh.mesh;
  assert.equal(old.p.count,fresh.p.count);
  assert.deepEqual(old.mesh.geometry.index.array,mesh.geometry.index.array);
  const p=new T.Vector3(),q=new T.Vector3();
  let moved=0;
  for(let i=0;i<old.p.count;i++){
    p.fromBufferAttribute(old.p,i);q.fromBufferAttribute(fresh.p,i);
    const expected=beltPoint(p);
    if(expected){
      assert.ok(expected.distanceTo(q)<.00015);
      moved++;
    }else assert.equal(p.distanceTo(q),0);
  }
  assert.ok(moved>250,moved);
  for(const [attr,data] of Object.entries(old.mesh.geometry.attributes))
    if(!['position','normal'].includes(attr))
      assert.deepEqual(data.array,mesh.geometry.attributes[attr].array,attr);
  const prior=[],next=[];
  old.model.traverse(o=>{if(o.isMesh)prior.push(o);});
  fresh.model.traverse(o=>{if(o.isMesh)next.push(o);});
  assert.equal(prior.length,next.length);
  assert.equal(next.length,compactDraws);
  const count=next.reduce((total,o)=>total+o.geometry.index.count/3,0);
  assert.ok(count<500000,count);
  for(const [i,a] of prior.entries()){
    const b=next[i];
    assert.equal(a.name,b.name);
    if(a.name===name)continue;
    assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array);
    assert.deepEqual(a.geometry.attributes.normal.array,b.geometry.attributes.normal.array);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
  }
  const remaining=blenderFaces.map(points=>points.map(p=>new T.Vector3(...p)));
  const ids=mesh.geometry.index.array;
  let matched=0,maxError=0;
  for(let i=0;i<ids.length;i+=3){
    const corners=Array.from(ids.slice(i,i+3));
    if(!corners.some(id=>beltPoint(p.fromBufferAttribute(old.p,id))))continue;
    const points=corners.map(id=>new T.Vector3().fromBufferAttribute(fresh.p,id));
    const k=remaining.findIndex(triangle=>points.every(v=>triangle.some(w=>v.distanceTo(w)<.002)));
    assert.ok(k>=0,'Browser foil differs from reopened Blender triangle');
    const [reference]=remaining.splice(k,1);
    maxError=Math.max(maxError,...points.map(v=>Math.min(...reference.map(w=>v.distanceTo(w)))));
    matched++;
  }
  assert.equal(matched,blenderFaces.length);
  assert.equal(remaining.length,0);
  console.log({moved,draws:next.length,triangles:count,matched,maxError});
});

test('all retained fixture footprints meet the actual browser slope and use their own texture entry',()=>{
  const {mesh}=station();
  const tris=nearbyTriangles(mesh.geometry);
  const data=fixtureLookup(slopingBeltFixtures),width=data.length/8;
  assert.equal(slopingBeltFixtures.length,171);
  assert.equal(slopingBeltFixtures.filter(f=>f[6]===1).length,28);
  assert.deepEqual(slopingBeltFixtures.map(f=>f.slice(6)),dockingFixtures.map(f=>f.slice(6)));
  let error=0;
  for(const [i,f] of slopingBeltFixtures.entries()){
    const center=new T.Vector3(...f.slice(0,3));
    const normal=new T.Vector3(...f.slice(3,6)).normalize();
    const side=new T.Vector3(-center.z,0,center.x).normalize();
    side.addScaledVector(normal,-side.dot(normal)).normalize();
    const up=normal.clone().cross(side);
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12;
      const p=center.clone().addScaledVector(side,.595*Math.cos(a)).addScaledVector(up,.595*Math.sin(a));
      const ray=new T.Ray(p.clone().addScaledVector(normal,.08),normal.clone().negate());
      const hit=rayHit(tris,ray);
      assert.ok(hit,'fixture '+f.slice(7)+' has missing slope');
      const distance=hit.distanceTo(p);
      error=Math.max(error,distance);
      assert.ok(distance<.057,'fixture '+f.slice(7)+' offset '+distance);
      const bearing=(Math.atan2(p.z,p.x)+2*Math.PI)%(2*Math.PI);
      const index=Math.floor(bearing*width/(2*Math.PI));
      assert.equal(data[(index+width)*4+3],i,'nearest fixture at the perimeter');
    }
  }
  console.log({fixed:slopingBeltFixtures.length,footprints:171*24,maxError:error});
});
