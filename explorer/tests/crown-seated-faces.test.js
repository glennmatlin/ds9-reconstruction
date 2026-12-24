import {compactDraws} from './exterior-topology.js';
import {fitOpsReceiver} from '../src/ops-receiver-hardware.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {station,materials} from '../src/station.js';
import {buildCore} from '../src/core.js';
import {buildOperationsShoulderPreview} from '../src/operations-shoulder.js';
import {omitCrownSeatedFaces} from '../src/crown-seated-faces.js';

function objects(root) {
  const model=[];
  root.traverse(o=>{if(o.isMesh)model.push(o);});
  return model;
}
const triangleCount=root=>objects(root).reduce((sum,o)=>sum+o.geometry.index.count/3,0);

function corner(mesh,i) {
  return new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld);
}
function trianglePositions(mesh,start) {
  return [0,1,2].map(i=>corner(mesh,mesh.geometry.index.getX(start+i)));
}
function signature(mesh,i) {
  const {geometry}=mesh;
  const attrs=Object.entries(geometry.attributes).sort(([a],[b])=>a.localeCompare(b));
  return [0,1,2].map(j=>attrs.map(([,a])=>{
    const id=geometry.index.getX(i+j);
    return Array.from(a.array.subarray(id*a.itemSize,(id+1)*a.itemSize)).join(',');
  }).join('|')).join('/');
}
function exactMesh(a,b) {
  assert.equal(a.name,b.name);
  assert.equal(a.material.name,b.material.name);
  assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
  assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
  assert.deepEqual(Object.keys(a.geometry.attributes),Object.keys(b.geometry.attributes));
  for(const [name,attribute] of Object.entries(a.geometry.attributes)){
    assert.deepEqual(attribute.array,b.geometry.attributes[name].array);
  }
}
function bucketKey(a,b,c) {
  const p=a.clone().add(b).add(c).multiplyScalar(1/3);
  return p.toArray().map(x=>Math.floor(x*100));
}
function nearTriangle(a,b) {
  return a.every(p=>b.some(q=>p.distanceTo(q)<.0001));
}
function addTriangle(bins,corners,material) {
  const key=[material,...bucketKey(...corners)].join('/');
  if(!bins.has(key))bins.set(key,[]);
  bins.get(key).push(corners);
}
function hasTriangle(bins,corners,material) {
  const [i,j,k]=bucketKey(...corners);
  for(const a of [-1,0,1])for(const b of [-1,0,1])for(const c of [-1,0,1]){
    const hits=bins.get([material,i+a,j+b,k+c].join('/'));
    if(hits?.some(q=>nearTriangle(corners,q)))return true;
  }
  return false;
}

test('only strictly enclosed crown triangles disappear from the finished preview',()=>{
  const mat=materials();
  const source=buildCore(mat,{includeShoulder:false,preview:true,fitCoreCastings:true});
  buildOperationsShoulderPreview(source.getObjectByName('Promenade and upper core'),mat);
  fitOpsReceiver(source,mat);
  const removed=[];
  const count=omitCrownSeatedFaces(source,record=>removed.push(record));
  assert.equal(count,362);
  assert.equal(removed.length,count);

  const before=station({omitCrownBacks:false}),after=station();
  before.updateWorldMatrix(true,true);after.updateWorldMatrix(true,true);
  // Before the crossover grade, the station has a different total count.
  assert.equal(triangleCount(before)-triangleCount(after),362);
  assert.equal(objects(before).length,compactDraws);
  assert.equal(objects(after).length,compactDraws);
  const old=objects(before),next=objects(after);
  assert.equal(old.length,next.length);
  const finalLosses=new Map(),originalFaces=new Map();
  let missing=0;
  for(const [index,mesh] of old.entries()){
    const name=mesh.name,candidate=next[index];
    assert.equal(name,candidate.name);
    if(!name.startsWith('Ops and communications crown /')){
      exactMesh(mesh,candidate);
      continue;
    }
    assert.equal(mesh.material.name,candidate.material.name);
    assert.deepEqual(mesh.matrixWorld.elements,candidate.matrixWorld.elements);
    // Preserve every surviving attribute, including normals, and the winding
    // and order of each triangle. Removal is the only permitted difference.
    let j=0;
    for(let i=0;i<mesh.geometry.index.count;i+=3){
      const corners=trianglePositions(mesh,i);
      addTriangle(originalFaces,corners,mesh.material.name);
      if(j<candidate.geometry.index.count&&signature(mesh,i)===signature(candidate,j)){
        j+=3;
      }else{
        addTriangle(finalLosses,corners,mesh.material.name);
        missing++;
      }
    }
    assert.equal(j,candidate.geometry.index.count);
  }
  assert.equal(missing,count);

  // Every audited enclosing host still has all of its original faces
  // in the final pre-optimization station, after all passage cuts.
  // Hosts may also lose faces strictly inside other retained solids,
  // but no outside boundary of their union is removed.
  const auditedHosts=new Set();
  for(const {mesh,backing,corners} of removed){
    assert.ok(hasTriangle(finalLosses,corners,mesh.material.name),mesh.name);
    for(const p of corners)assert.ok(backing.planes.every(q=>q.normal.dot(p)<q.offset-.001));
    if(auditedHosts.has(backing.mesh))continue;
    auditedHosts.add(backing.mesh);
    const {points,index}=backing;
    for(let i=0;i<index.length;i+=3){
      const face=[points[index[i]],points[index[i+1]],points[index[i+2]]];
      // Degenerate source triangles are removed by the existing batch step.
      if(face[1].clone().sub(face[0]).cross(face[2].clone().sub(face[0])).lengthSq()<1e-15)continue;
      assert.ok(hasTriangle(originalFaces,face,backing.mesh.material.name),
        'Host cut or altered: '+backing.mesh.name);
    }
  }
  assert.ok(auditedHosts.size>10);
  const assembled=assembledStation(),assembledBaseline=assembledStation({omitCrownBacks:false});
  assert.equal(triangleCount(assembledBaseline)-triangleCount(assembled),362);
  assert.ok(triangleCount(assembled)<500000);
  assert.equal(objects(assembled).length,compactDraws);
  console.log({removed:count,hostMeshes:auditedHosts.size,draws:objects(assembled).length,
    triangles:triangleCount(assembled)});
});

test('full detail ignores the browser crown omission flag',()=>{
  const options={fullDetail:true,fitCoreCastings:false,finishReceivers:false};
  const a=assembledStation({...options,omitCrownBacks:false});
  const b=assembledStation({...options,omitCrownBacks:true});
  a.updateWorldMatrix(true,true);b.updateWorldMatrix(true,true);
  assert.equal(triangleCount(a),triangleCount(b));
  const old=objects(a),next=objects(b);
  assert.equal(old.length,next.length);
  for(const [i,mesh] of old.entries())exactMesh(mesh,next[i]);
});
