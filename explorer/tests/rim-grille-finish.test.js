import test from 'node:test';
import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {collectRimGrilles} from '../src/rim-grille-finish.js';

function meshes(model){
  const result=[];
  model.updateWorldMatrix(true,true);
  model.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}
function signature(g,ids){
  const p=g.attributes.position,n=g.attributes.normal;
  return ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)].join(',')).join('/');
}

test('all 54 compact housings use four supported perforation fields and retain their other casting faces',()=>{
  const source=collectRimGrilles(buildDocking(materials(),{previewGrilles:true,previewArches:true,previewHinge:true}));
  assert.equal(source.size,432);
  const before=meshes(assembledStation({finishRimGrilles:false}));
  const after=meshes(assembledStation());
  assert.equal(before.length,compactDraws);assert.equal(after.length,compactDraws);
  const triangles=group=>group.reduce((n,o)=>n+o.geometry.index.count/3,0);
  assert.equal(triangles(before)-triangles(after),3780);
  assert.equal(triangles(after),compactTriangles);
  const affected=after.filter(o=>o.material.userData.rimGrilleFinish);
  assert.equal(affected.length,1);
  assert.equal(affected[0].name,'Docking ring / Oxidized metal');
  for(const [i,a] of before.entries()){
    const b=after[i];
    assert.equal(a.name,b.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.equal(a.material.name,b.material.name);
    if(b!==affected[0]){
      assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
      for(const key of Object.keys(a.geometry.attributes))
        assert.deepEqual(a.geometry.attributes[key].array,b.geometry.attributes[key].array);
    }
  }
  const g=affected[0].geometry,uv=g.attributes.grillePanelUv,ids=g.index.array;
  const expected=new Map(source);
  for(let i=0;i<ids.length;i+=3){
    const corners=Array.from(ids.slice(i,i+3)),key=signature(g,corners);
    const field=expected.get(key);
    if(field)expected.delete(key);
    for(const [j,vertex] of corners.entries()){
      const actual=[uv.getX(vertex),uv.getY(vertex),uv.getZ(vertex)];
      assert.deepEqual(actual,field?field[j]:[-1,0,0]);
    }
  }
  assert.equal(expected.size,0);
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  affected[0].material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/rimGrilleCoord.xy\*vec2\(10.0,4.0\)/);
  assert.match(shader.fragmentShader,/boreRadius=0.265/);
  assert.match(shader.fragmentShader,/if\(grilleFace\)/);
  const full=meshes(assembledStation({fullDetail:true,finishRimGrilles:true}));
  assert.ok(full.every(o=>!o.material.userData.rimGrilleFinish));
  assert.ok(full.every(o=>!o.geometry.attributes.grillePanelUv));
});
