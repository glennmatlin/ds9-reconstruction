import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {buildBridges} from '../src/bridges.js';
import {materials} from '../src/station.js';
import {gradeMesh} from '../src/grade-mesh.js';
import {hullGrade} from '../src/elevations.js';

function meshes(root){
  const result=[];
  root.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}

function signature(g,ids,names=Object.keys(g.attributes)){
  return ids.map(i=>names.flatMap(name=>{
    const attribute=g.attributes[name],v=[];
    for(let k=0;k<attribute.itemSize;k++)v.push(attribute.getComponent(i,k));
    return v;
  }).join(',')).join('/');
}

function triangleKeys(g,names){
  const keys=[];
  for(let i=0;i<g.index.count;i+=3)
    keys.push(signature(g,[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)],names));
  return keys;
}

test('all sixty compact seats fold under the existing plates, preserve stock geometry and use exactly 120 additional triangles', t=>{
  const before=meshes(assembledStation({finishCrossoverApproachMounts:false}));
  const after=meshes(assembledStation());
  assert.equal(before.length,after.length);
  assert.ok(after.length<180);
  const triangles=list=>list.reduce((n,o)=>n+o.geometry.index.count/3,0);
  assert.equal(triangles(after)-triangles(before),120);
  assert.ok(triangles(after)<500000);

  const raw=buildBridges(materials(),{
    omitSeatedFaces:true,exteriorShoulder:true,exteriorRoof:true,exteriorBelt:true,
    paintShortLinks:true,exteriorApproachMounts:true
  });
  let seats=0;
  for(const [i,a] of before.entries()){
    const b=after[i],g=a.geometry,h=b.geometry;
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    const match=/^(Crossover [123]) \/ Pale alloy$/.exec(a.name);
    if(!match){
      assert.deepEqual(g.index.array,h.index.array);
      for(const [name,attr] of Object.entries(g.attributes))assert.deepEqual(attr.array,h.attributes[name].array);
      continue;
    }
    const required=new Map();
    for(const key of triangleKeys(g))required.set(key,(required.get(key)??0)+1);
    const extra=[];
    for(let k=0;k<h.index.count;k+=3){
      const ids=[h.index.getX(k),h.index.getX(k+1),h.index.getX(k+2)];
      const key=signature(h,ids),count=required.get(key)??0;
      if(count){
        if(count===1)required.delete(key);
        else required.set(key,count-1);
      }else{
        extra.push(signature(h,ids,['position','normal']));
        for(const id of ids)assert.equal(h.attributes.crossoverCoord.getZ(id),0,'painted hidden return');
      }
    }
    assert.equal(required.size,0,'lost original plate or trim face');
    assert.equal(extra.length,40);
    const wanted=[];
    const arm=raw.getObjectByName(match[1]);
    for(const folded of arm.children.filter(o=>o.name.endsWith(' folded end'))){
      const plate=arm.children[arm.children.indexOf(folded)-1];
      assert.equal(plate.name+' folded end',folded.name);
      const side=folded.name.startsWith('Dorsal')?1:-1;
      const p=plate.geometry.attributes.position,f=folded.geometry.attributes.position;
      for(const k of [0,1]){
        const top=new T.Vector3().fromBufferAttribute(p,p.count-2+k);
        const point=new T.Vector3().fromBufferAttribute(f,k);
        assert.deepEqual(point.toArray(),top.toArray());
        const base=new T.Vector3().fromBufferAttribute(f,3-k);
        assert.equal(top.x,base.x);
        assert.equal(top.z,base.z);
        assert.ok(Math.abs(side*(top.y-base.y)-.62)<0.00001);
      }
      gradeMesh(folded,hullGrade);
      wanted.push(...triangleKeys(folded.geometry,['position','normal']));
      seats++;
    }
    assert.deepEqual(extra.sort(),wanted.sort(),'actual folded end faces differ from the source mounts');
  }
  assert.equal(seats,60);
  t.diagnostic(JSON.stringify({seats,triangles:triangles(after),draws:after.length,netTriangles:120}));
});

test('the untouched native generator retains the original approach sheet geometry',()=>{
  const source=buildBridges(materials());
  let seats=0,plates=0;
  source.traverse(o=>{
    if(o.name.endsWith(' folded end'))seats++;
    if(o.name.endsWith('pylon approach armor'))plates++;
  });
  assert.equal(plates,60);
  assert.equal(seats,0);
});
