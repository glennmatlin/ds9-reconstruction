import {compactDraws} from './exterior-topology.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,ShaderLib} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {batch} from '../src/parts.js';
import {buildOperationsShoulderPreview} from '../src/operations-shoulder.js';
import {
  finishOperationsShoulder, shoulderPaintName, shoulderWashBoundary,
} from '../src/operations-shoulder-paint.js';
import {buildStages,materials} from '../src/station.js';

const hullName = 'Promenade and upper core / Titanium';
const lightName = 'Promenade and upper core / Pale alloy';

function meshes(root) {
  const result = [];
  root.traverse(obj => {if(obj.isMesh) result.push(obj);});
  return result;
}

function exactMesh(a, b) {
  assert.equal(a.name,b.name);
  assert.equal(a.material.name,b.material.name);
  assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
  assert.equal(a.castShadow,b.castShadow);
  assert.equal(a.receiveShadow,b.receiveShadow);
  assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
  assert.deepEqual(Object.keys(a.geometry.attributes),Object.keys(b.geometry.attributes));
  for(const [name,attribute] of Object.entries(a.geometry.attributes)) {
    assert.deepEqual(attribute.array,b.geometry.attributes[name].array);
  }
}

function faces(geometry) {
  const {position,normal,shoulderTag}=geometry.attributes;
  const ids=geometry.index.array;
  const result=[];
  for(let i=0;i<ids.length;i+=3) {
    const vs=[ids[i],ids[i+1],ids[i+2]];
    const tags=vs.map(v=>shoulderTag?.getX(v)??0);
    assert.ok(tags.every(t=>t===tags[0]&&(t===0||t===1)));
    const key=vs.map(v=>[position.getX(v),position.getY(v),position.getZ(v),
      normal.getX(v),normal.getY(v),normal.getZ(v)].join(',')).join('/');
    const radius=vs.map(v=>Math.hypot(position.getX(v),position.getZ(v)));
    result.push({key,tag:tags[0],radius});
  }
  return result;
}

test('compact paint has exact tagged faces and preserves the station draw count',()=>{
  const stock=assembledStation({finishShoulderPaint:false}),painted=assembledStation();
  stock.updateWorldMatrix(true,true);
  painted.updateWorldMatrix(true,true);
  const old=meshes(stock),next=meshes(painted);
  assert.equal(old.length,compactDraws);
  assert.equal(next.length,compactDraws);
  const count=list=>list.reduce((sum,o)=>sum+o.geometry.index.count/3,0);
  assert.equal(count(next),count(old));
  assert.ok(count(next)<500000);

  const tagged=next.filter(obj=>obj.geometry.attributes.shoulderTag);
  assert.equal(tagged.length,1);
  const hull=tagged[0];
  assert.equal(hull.name,hullName);
  assert.equal(hull.material.name,'Titanium');
  assert.equal(next.filter(obj=>obj.material===hull.material).length,1);
  assert.equal(next.filter(obj=>obj.material.userData.shoulderPaintAmount).length,1);
  for(const [i,a] of old.entries()) {
    assert.equal(a.name,next[i].name);
    if(![hullName,lightName].includes(a.name)) exactMesh(a,next[i]);
  }
  const attr=hull.geometry.attributes.shoulderTag;
  assert.ok(attr.array instanceof Uint8Array);
  assert.equal(attr.itemSize,1);
  assert.equal(attr.normalized,true);
  assert.ok(attr.array.every(v=>v===0||v===255));
  assert.equal(attr.count,hull.geometry.attributes.position.count);

  // Independent original preview, with only its named casting parts selected.
  const palette=materials(),preview=new Group();
  buildOperationsShoulderPreview(preview,palette);
  const finish=finishOperationsShoulder(preview,palette);
  const expected=meshes(batch(preview)).find(mesh=>mesh.material===finish);
  const paintedFaces=faces(hull.geometry).filter(f=>f.tag===1);
  const paintKeys=paintedFaces.map(f=>f.key);
  assert.equal(paintKeys.length,3304);
  assert.deepEqual(paintKeys,faces(expected.geometry).map(f=>f.key));
  const bands=paintedFaces.map(f=>f.radius.every(r=>r>shoulderWashBoundary+0.1)||
    f.radius.every(r=>r<shoulderWashBoundary-0.1));
  assert.ok(bands.every(Boolean));
  assert.ok(paintedFaces.some(f=>f.radius.every(r=>r>shoulderWashBoundary)));
  assert.ok(paintedFaces.some(f=>f.radius.every(r=>r<shoulderWashBoundary)));

  // The two existing palette batches preserve every triangle, winding and
  // normal. The untouched colors keep their original order inside each batch.
  const oldHull=faces(stock.getObjectByName(hullName).geometry).map(f=>f.key);
  const oldLight=faces(stock.getObjectByName(lightName).geometry).map(f=>f.key);
  const upper=new Set(paintedFaces.filter(f=>f.radius.every(r=>r<shoulderWashBoundary)).map(f=>f.key));
  const lower=new Set(paintedFaces.filter(f=>f.radius.every(r=>r>shoulderWashBoundary)).map(f=>f.key));
  const unpaintedHull=faces(hull.geometry).filter(f=>f.tag===0).map(f=>f.key);
  const unpaintedLight=faces(painted.getObjectByName(lightName).geometry).map(f=>f.key);
  assert.deepEqual(unpaintedHull,oldHull.filter(k=>!upper.has(k)));
  assert.deepEqual(unpaintedLight,oldLight.filter(k=>!lower.has(k)));
  assert.deepEqual([...unpaintedHull,...unpaintedLight,...paintKeys].sort(),[...oldHull,...oldLight].sort());

  const {hull:metal,light}=materials();
  assert.ok(hull.material.color.equals(metal.color));
  assert.equal(hull.material.metalness,metal.metalness);
  assert.equal(hull.material.roughness,metal.roughness);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  hull.material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.shoulderLowerColor.value.equals(light.color));
  assert.equal(shader.uniforms.shoulderPaintAmount.value,1);
  assert.match(shader.vertexShader,/shoulderPaintTag = shoulderTag/);
  assert.match(shader.fragmentShader,/if \(shoulderPaintTag > 0.5\)/);
  assert.match(shader.fragmentShader,/float distanceToToe/);
  console.log({draws:next.length,triangles:count(next),taggedFaces:paintKeys.length, unpaintedHostFaces:unpaintedHull.length});
});

test('default full film intake has the original names, faces and attributes',()=>{
  const opts={fullDetail:true,fitCoreCastings:false,finishReceivers:false};
  const old=buildStages({...opts,finishShoulderPaint:false}).next().value.root;
  const next=buildStages(opts).next().value.root;
  old.updateWorldMatrix(true,true);
  next.updateWorldMatrix(true,true);
  const a=meshes(old),b=meshes(next);
  assert.equal(a.length,b.length);
  for(const [i,mesh] of a.entries()) {
    exactMesh(mesh,b[i]);
    assert.equal(b[i].geometry.attributes.shoulderTag,undefined);
    assert.equal(b[i].material.userData.shoulderPaintAmount,undefined);
    assert.notEqual(b[i].material.name,shoulderPaintName);
  }
});
