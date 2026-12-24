import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildCore} from '../src/core.js';
import {materials} from '../src/station.js';
import {assembledStation} from '../src/assembled-station.js';
import {elevation} from '../src/elevations.js';
import {fitOpsReceiver,opsReceiverLayout} from '../src/ops-receiver-hardware.js';

const meshes=root=>{
  root.updateWorldMatrix(true,true);
  const result=[];root.traverse(o=>{if(o.isMesh)result.push(o);});return result;
};
const count=group=>group.reduce((s,m)=>s+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
const replacementNames=new Set(opsReceiverLayout.remove.map(p=>p.name));

test('both physical receiver subassemblies use the canonical fitted profiles',()=>{
  const m=materials(),root=buildCore(m,{includeShoulder:false,preview:true});
  const original=meshes(root).filter(o=>replacementNames.has(o.name));
  assert.equal(original.length,144);
  assert.equal(count(original),1728);
  fitOpsReceiver(root,m);
  const stock=meshes(root);
  assert.ok(stock.every(o=>!replacementNames.has(o.name)));
  const added=stock.filter(o=>o.name==='Ops arm access frame'||o.name==='Ops receiver louver cartridge');
  assert.equal(added.length,30);
  assert.equal(count(added),1896);
  const point=new T.Vector3(),expected=new T.Vector3();
  const specs=opsReceiverLayout.pieces.filter(p=>p.role!=='rib');
  for(const [i,part] of specs.entries()){
    const mesh=added[i],g=mesh.geometry,p=g.attributes.position;
    const group=[part,...(part.role==='cheek'?opsReceiverLayout.pieces.filter(q=>q.role==='rib'&&q.assembly===part.assembly):[])];
    let index=0;
    for(const spec of group)for(const k of spec.triangles.flat()){
      point.fromBufferAttribute(p,index++).applyMatrix4(mesh.matrixWorld);
      point.y+=elevation.core;expected.fromArray(spec.vertices[k]);
      assert.ok(point.distanceTo(expected)<.001);
    }
    assert.equal(index,p.count);
  }
});

test('compact station retains all exterior draws and other component data',()=>{
  const before=meshes(assembledStation({finishOpsReceiver:false}));
  const after=meshes(assembledStation());
  assert.equal(before.length,after.length);
  assert.equal(count(after)-count(before),360);
  assert.ok(after.length<180&&count(after)<500000);
  const affected=new Set(['Ops and communications crown / Titanium','Ops and communications crown / Bronze']);
  for(const [i,m] of before.entries()){
    const n=after[i];
    assert.equal(m.name,n.name);assert.equal(m.material.name,n.material.name);
    assert.deepEqual(m.matrixWorld.elements,n.matrixWorld.elements);
    if(affected.has(m.name))continue;
    assert.deepEqual(m.geometry.index.array,n.geometry.index.array);
    for(const name of Object.keys(m.geometry.attributes))
      assert.deepEqual(m.geometry.attributes[name].array,n.geometry.attributes[name].array);
  }
  console.log({draws:after.length,triangles:count(after),newTriangles:360});
});
test('the full exporter retains the original stock receiver hardware',()=>{
  const baseline=meshes(assembledStation({fullDetail:true,finishOpsReceiver:false}));
  const candidate=meshes(assembledStation({fullDetail:true,finishOpsReceiver:true}));
  assert.equal(baseline.length,candidate.length);
  for(const [i,a] of baseline.entries()){
    const b=candidate[i];
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
    for(const name of Object.keys(a.geometry.attributes))
      assert.deepEqual(a.geometry.attributes[name].array,b.geometry.attributes[name].array);
  }
});
