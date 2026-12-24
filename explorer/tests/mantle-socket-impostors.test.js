import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildStages,materials} from '../src/station.js';
import {applyMantleSocketImpostors} from '../src/mantle-socket-impostors.js';
import {mantleSocketSeats} from '../src/mantle-socket-seats.js';

test('mantle sockets replace only the 594 inherited sloping marks after batching',()=>{
  const {root}=buildStages({finishMantleSockets:false}).next().value;
  const core=root.getObjectByName('Core');
  const target=core.getObjectByName('Promenade and upper core / Recess');
  const old=target.geometry,source=target.material;
  const unaffected=[];
  core.traverse(o=>{if(o.isMesh&&o!==target)unaffected.push([o,o.geometry,o.material]);});
  const counts=applyMantleSocketImpostors(core,materials());
  assert.deepEqual(counts,{removed:1188,inserted:1158});
  for(const [o,geometry,material] of unaffected){
    assert.equal(o.geometry,geometry);
    assert.equal(o.material,material);
  }
  assert.equal(target.material.name,source.name);
  assert.equal(target.material.color.getHex(),source.color.getHex());
  assert.equal(target.material.roughness,source.roughness);
  const geometry=target.geometry;
  assert.equal(old.index.count-geometry.index.count,90);
  const oldVertices=old.getAttribute('position').count;
  assert.deepEqual(geometry.getAttribute('position').array.slice(0,3*oldVertices),old.getAttribute('position').array);
  assert.deepEqual(geometry.getAttribute('normal').array.slice(0,3*oldVertices),old.getAttribute('normal').array);
  const mask=geometry.getAttribute('mantleSocketCoord');
  assert.equal(mask.count,oldVertices+4*579);
  for(let i=0;i<oldVertices;i++)assert.equal(mask.getZ(i),0);
  const rows=[0,0,0,0,0];
  for(const [i,[,row,,x,y,z,nx,ny,nz,r]] of mantleSocketSeats.entries()){
    rows[row]++;
    const center=new T.Vector3(),normal=new T.Vector3(nx,ny,nz).normalize();
    for(let j=0;j<4;j++){
      const index=oldVertices+4*i+j;
      center.add(new T.Vector3().fromBufferAttribute(geometry.getAttribute('position'),index));
      assert.equal(mask.getZ(index),1);
      assert.ok(Math.abs(mask.getW(index)-r)<1e-7);
    }
    center.multiplyScalar(.25);
    assert.ok(center.distanceTo(new T.Vector3(x,y,z).addScaledVector(normal,.132))<1e-5);
  }
  assert.deepEqual(rows,[126,123,106,106,118]);
  assert.throws(()=>applyMantleSocketImpostors(core,materials()));
});
