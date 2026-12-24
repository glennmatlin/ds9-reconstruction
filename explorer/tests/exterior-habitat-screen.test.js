import test from 'node:test';
import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {habitatPlateUV} from '../src/habitat-cladding.js';
import {screenAlpha} from '../src/exterior-habitat-screen.js';
import {exteriorPlateMap,solidPlateRelief} from '../src/exterior-plate-map.js';
import {createHash} from 'node:crypto';

function meshes(root){
  const result=[];
  root.updateWorldMatrix(true,true);
  root.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}

test('exterior housing screen retains the original viewing geometry and reciprocal transparency',()=>{
  const before=meshes(assembledStation({finishHabitatScreen:false}));
  const after=meshes(assembledStation());
  assert.equal(after.length,before.length);
  assert.equal(after.length,compactDraws);
  assert.equal(after.reduce((sum,o)=>sum+o.geometry.index.count/3,0),compactTriangles);
  for(let i=0;i<before.length;i++){
    const a=before[i],b=after[i];
    assert.equal(a.name,b.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.equal(a.material.name,b.material.name);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
    for(const [key,attr] of Object.entries(a.geometry.attributes))
      assert.deepEqual(attr.array,b.geometry.attributes[key].array);
    assert.equal(a.castShadow,b.castShadow);
    assert.equal(a.receiveShadow,b.receiveShadow);
    if(b.material.userData.exteriorHabitatCladding||b.material.userData.exteriorHabitatScreen)continue;
    assert.equal(a.material.color.getHex(),b.material.color.getHex());
    assert.equal(a.material.metalness,b.material.metalness);
    assert.equal(a.material.roughness,b.material.roughness);
    assert.equal(a.material.opacity,b.material.opacity);
    assert.equal(a.material.emissive?.getHex(),b.material.emissive?.getHex());
  }
  const target=after.filter(o=>o.material.userData.exteriorHabitatScreen);
  assert.equal(target.length,1);
  const pane=target[0],m=pane.material;
  assert.equal(pane.name,'Habitat ring / Habitat residential glazing');
  assert.equal(pane.geometry.index.count/3,9560);
  assert.equal(pane.geometry.attributes.position.count,13690);
  assert.equal(m.side,T.DoubleSide);
  assert.equal(m.transparent,true);
  assert.equal(m.depthWrite,false);
  assert.equal(m.alphaTest,0);
  assert.ok(m.opacity<.9&&m.opacity>.5);
  assert.equal(m.emissive.getHex(),0);
  const plate=after.find(o=>o.material.userData.exteriorHabitatCladding).material;
  assert.equal(m.map,plate.map);
  assert.notEqual(m.bumpMap,plate.bumpMap);
  assert.equal(m.bumpScale,plate.bumpScale);
  assert.equal(m.alphaMap,m.roughnessMap);
  const {position:p,uv}=pane.geometry.attributes;
  const indices=pane.geometry.index.array;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const u=T.MathUtils.radToDeg(Math.atan2(-z,x));
    const expected=habitatPlateUV(x,y,z,u);
    const turn=(uv.getX(i)-expected[0])/12;
    assert(Math.abs(turn-Math.round(turn))<1e-6);
    assert(Math.abs(uv.getY(i)-expected[1])<1e-6);
  }
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=indices.subarray(i,i+3);
    const us=[uv.getX(a),uv.getX(b),uv.getX(c)];
    assert(Math.max(...us)-Math.min(...us)<.15);
  }
  const fields=exteriorPlateMap(),alpha=screenAlpha(fields.lensMask);
  assert.deepEqual(plate.bumpMap.image.data,solidPlateRelief(fields));
  assert.deepEqual(m.bumpMap.image.data,fields.heightField);
  assert.equal(m.bumpScale,.24);
  assert.deepEqual([fields.width,fields.height],[2048,384]);
  assert.ok(alpha.some(v=>v<100));
  assert.ok(alpha.some(v=>v===255));
  for(let i=0;i<alpha.length;i++){
    assert.equal(m.alphaMap.image.data[i*4+1],alpha[i]);
    assert(m.opacity*alpha[i]/255<.9);
    assert(m.opacity*alpha[i]/255>.1);
  }
});

test('full asset and optional stock comparison preserve original glazing',()=>{
  for(const options of [{fullDetail:true,finishHabitatScreen:true},{finishHabitatScreen:false}]){
    const all=meshes(assembledStation(options));
    assert(all.every(o=>!o.material.userData.exteriorHabitatScreen));
    assert(all.every(o=>!o.material.userData.exteriorHabitatCladding));
    const pane=all.find(o=>o.name==='Habitat ring / Habitat residential glazing');
    assert.equal(pane.material.opacity,.15);
    assert.equal(pane.material.alphaMap,null);
  }
});

test('the solid group returns preserve the exact original glass relief and signed perimeter reduction',()=>{
  const fields=exteriorPlateMap(),after=solidPlateRelief(fields),old=fields.heightField;
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  assert.equal(hash(old),'841c3a9920733b9ae45965b0bda4953125af54a3c9e7da0b96ae45990abe3e43');
  assert.equal(hash(after),'0eff53da0e206e5cfc11f2a7fa9455b573b020e868dd274e37d4bb9deca7bd55');
  const delta=Uint8Array.from(old,(v,i)=>v-after[i]);
  assert.equal(hash(delta),'abc70abf0a6aea52639633a2b515e898a2a10a17eb1f0841ff35b063defd7a53');
  assert.equal(delta.reduce((n,v)=>n+Number(v>0),0),59035);
  assert.equal(delta.reduce((n,v)=>Math.max(n,v),0),107);
});
