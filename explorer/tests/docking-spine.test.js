import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,BufferGeometry,Float32BufferAttribute,Group,Mesh,Ray,Raycaster,Triangle,Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {openPassages} from '../src/passages.js';
import {materials} from '../src/station.js';

function faces(mesh){
  const {attributes:{position,normal},index}=mesh.geometry;
  return Array.from({length:index.count/3},(_,i)=>{
    const ids=[index.getX(i*3),index.getX(i*3+1),index.getX(i*3+2)];
    const points=ids.map(v=>new Vector3().fromBufferAttribute(position,v));
    const normals=ids.map(v=>new Vector3().fromBufferAttribute(normal,v));
    const key=points.map((p,j)=>[...p.toArray(),...normals[j].toArray()].join(',')).join(';');
    return {key,points,normals,triangle:new Triangle(...points)};
  });
}

function removedFaces(previous,proposed){
  const keep=new Map();
  for(const {key} of faces(proposed))keep.set(key,(keep.get(key)??0)+1);
  const removed=[];
  for(const face of faces(previous)){
    const count=keep.get(face.key);
    if(!count)removed.push(face);
    else if(count===1)keep.delete(face.key);
    else keep.set(face.key,count-1);
  }
  assert.equal(keep.size,0,'The retained faces and normals must match their sources');
  return removed;
}

const ray=new Ray(),point=new Vector3(),direction=new Vector3();
function intersects(edges,face){
  for(const [i,a] of edges.entries()){
    const b=edges[(i+1)%3];
    const length=direction.subVectors(b,a).length();
    if(length<1e-10)continue;
    ray.set(a,direction.multiplyScalar(1/length));
    const hit=ray.intersectTriangle(face.a,face.b,face.c,false,point);
    if(hit&&hit.distanceTo(a)<length+.0001)return true;
  }
  return false;
}

test('the covered spine faces lie inside the installed plating and away from all routed openings',t=>{
  const m=materials(),before=buildDocking(m,{retainCoveredSpine:true}),after=buildDocking(m);
  before.updateWorldMatrix(true,true);
  const structural='Continuous structural spine';
  const original=before.getObjectByName(structural),fitted=after.getObjectByName(structural);
  assert.equal(fitted.children.length,original.children.length);
  const deleted=original.children.flatMap((mesh,i)=>removedFaces(mesh,fitted.children[i]));
  assert.equal(deleted.length,3050);
  const shell=before.children.filter(o=>o.name.startsWith('Docking ring hull section ')).map(
    section=>section.children[0]);
  const panels=shell.map(mesh=>faces(mesh).map(f=>({...f,box:new Box3().setFromPoints(f.points)})));
  const cast=new Raycaster(),center=new Vector3(),axis=new Vector3(),box=new Box3();
  let clearance=Infinity;
  for(const {points,triangle} of deleted){
    triangle.getMidpoint(center);
    const bearing=(360+180*Math.atan2(center.z,center.x)/Math.PI)%360;
    const index=Math.floor(bearing/30);
    axis.set(center.x,0,center.z).normalize();
    for(const sign of [-1,1]){
      cast.set(center,axis.clone().multiplyScalar(sign));
      const hits=cast.intersectObject(shell[index],false);
      assert.ok(hits.length%2===1&&hits[0].distance>.85,'Spine facet exposed at '+center.toArray());
      clearance=Math.min(clearance,hits[0].distance);
    }
    box.setFromPoints(points);
    for(const panel of panels[index]){
      if(!panel.box.intersectsBox(box))continue;
      assert.ok(!intersects(points,panel.triangle)&&!intersects(panel.points,triangle),
        'A removed face crosses the installed pressure skin at '+center.toArray());
    }
  }

  // Run the removed faces through exactly the same room, lock and corridor
  // cuts as the model. Any changed face would put an omission in a live void.
  const removed=new BufferGeometry();
  for(const [name,field] of [['position','points'],['normal','normals']]){
    const data=deleted.flatMap(face=>face[field].flatMap(v=>v.toArray()));
    removed.setAttribute(name,new Float32BufferAttribute(data,3));
  }
  removed.setIndex(Array.from({length:3*deleted.length},(_,i)=>i));
  const part=new Group();
  part.name='Docking ring';
  const mesh=new Mesh(removed,m.hull);
  part.add(mesh);
  openPassages(part);
  assert.deepEqual(faces(mesh).map(f=>f.key),deleted.map(f=>f.key));
  t.diagnostic(deleted.length+' enclosed faces removed. Minimum sampled shell overlap '+clearance.toFixed(2)+' m.');
});
