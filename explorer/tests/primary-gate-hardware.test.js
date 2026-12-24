import test from 'node:test';
import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import crypto from 'node:crypto';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {addPrimaryGateHardware} from '../src/primary-gate-hardware.js';
import table from '../blender/src/s1a-gate-hardware.json' with {type:'json'};

const placements=[0,2*Math.PI/3,4*Math.PI/3];
const names=['Jaw root rib collar','Jaw inward rib insert'];
const roles=['collar','tip'];
const meshes=root=>{
  root.updateWorldMatrix(true,true);
  const result=[];root.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
};
const triangles=parts=>parts.reduce((s,o)=>s+o.geometry.index.count/3,0);
const close=(a,b)=>assert.ok(a.distanceTo(b)<.001, JSON.stringify([a,b]));

test('all twelve actual ribs use the exact canonical wrapped profile and correct flank',()=>{
  const palette=materials(),dock=buildDocking(palette,{previewArches:true,previewHinge:true,previewGrilles:true});
  const tags=addPrimaryGateHardware(dock,palette);
  assert.equal(tags.size,72);
  const added=meshes(dock).filter(o=>names.includes(o.name));
  assert.equal(added.length,12);
  assert.equal(triangles(added),2184);
  let index=0;
  for(const angle of placements){
    const rotation=new T.Matrix4().makeRotationY(-angle);
    for(const pair of table.pairs){
      for(const [j,role] of roles.entries()){
        const part=added[index++],profile=pair[role],g=part.geometry,p=g.attributes.position;
        assert.equal(part.name,names[j]);
        assert.equal(part.material,palette.seam);
        assert.equal(p.count,profile.triangles.length*3);
        for(const [i,k] of profile.triangles.flat().entries()){
          const expected=new T.Vector3(...profile.vertices[k]).applyMatrix4(rotation);
          close(new T.Vector3().fromBufferAttribute(p,i),expected);
        }
        // Every new face lies outside the bore and behind the existing jaw tip.
        for(const v of profile.vertices){
          assert.ok(Math.abs(v[2])>10.8&&Math.hypot(v[0],v[2])<698);
        }
      }
    }
  }
});

test('compact station preserves all draws, original stock, and other guide fittings',()=>{
  const base=meshes(assembledStation({finishPrimaryGateHardware:false}));
  const candidate=meshes(assembledStation());
  assert.equal(base.length,compactDraws);assert.equal(candidate.length,compactDraws);
  assert.equal(triangles(base),compactTriangles-2184);
  assert.equal(triangles(candidate),compactTriangles);
  const stockGuide='Docking ring / Guide light',ribDraw='Docking ring / Recess';
  for(const [i,a] of base.entries()){
    const b=candidate[i],g=a.geometry,h=b.geometry;
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    if(a.name===ribDraw){
      assert.equal(h.index.count-g.index.count,2184*3);
      assert.deepEqual(h.index.array.slice(0,g.index.count),g.index.array);
      for(const key of Object.keys(g.attributes))
        assert.deepEqual(h.attributes[key].array.slice(0,g.attributes[key].array.length),g.attributes[key].array);
      continue;
    }
    assert.deepEqual(h.index.array,g.index.array);
    for(const key of Object.keys(g.attributes))
      assert.deepEqual(h.attributes[key].array,g.attributes[key].array);
    if(a.name===stockGuide){
      assert.equal(b.material.userData.primaryGateControlFinish,true);
      assert.deepEqual(b.material.color.toArray(),a.material.color.toArray());
      assert.deepEqual(b.material.emissive.toArray(),a.material.emissive.toArray());
      const marks=h.attributes.primaryGateControl.array;
      let count=0;
      for(let j=0;j<h.index.count;j+=3){
        const values=Array.from(h.index.array.slice(j,j+3)).map(k=>marks[k]);
        assert.ok(values.every(v=>v===values[0]));
        count+=values[0];
      }
      assert.equal(count,72);
      assert.equal(marks.reduce((sum,v)=>sum+v,0),144);
      assert.equal(marks.length,360);
      const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
      b.material.onBeforeCompile(shader);
      assert.match(shader.fragmentShader,/if\(gateCoat>0\.5\)diffuseColor.rgb=vec3\(0.029,0.067,0.143\)/);
      assert.match(shader.fragmentShader,/if\(gateCoat>0\.5\)totalEmissiveRadiance=vec3\(0.0\)/);
    }else assert.equal(h.attributes.primaryGateControl,undefined);
  }
});

function state(options){
  const hash=crypto.createHash('sha256');
  for(const mesh of meshes(assembledStation(options))){
    hash.update(mesh.name);
    hash.update(mesh.material.name);
    hash.update(JSON.stringify(mesh.matrixWorld.elements));
    for(const [name,a] of Object.entries(mesh.geometry.attributes)){
      hash.update(name);hash.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
    }
    const a=mesh.geometry.index.array;
    hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
    assert.equal(mesh.geometry.attributes.primaryGateControl,undefined);
    assert.equal(mesh.material.userData.primaryGateControlFinish,undefined);
  }
  return hash.digest('hex');
}
test('full exporter remains byte-identical with the compact gate option selected',()=>{
  const original=state({fullDetail:true,finishPrimaryGateHardware:false});
  if(global.gc)global.gc();
  assert.equal(state({fullDetail:true,finishPrimaryGateHardware:true}),original);
});
