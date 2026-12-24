import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {beltAtlas,beltParts,beltUV,collectBeltEdges} from '../src/belt-edge-finish.js';
import {beltPNG} from '../src/belt-edge-map-data.js';

const meshes=root=>{
  const result=[];root.updateWorldMatrix(true,true);
  root.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
};
const triangleCount=parts=>parts.reduce((n,o)=>n+o.geometry.index.count/3,0);

test('actual named bevel carriers match all 6,232 exact faces and the atlas dimensions',()=>{
  assert.equal(beltParts.length,72);
  assert.equal(beltParts.reduce((n,p)=>n+p.kept.length,0),6232);
  const source=collectBeltEdges(buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true}));
  assert.equal(source.size,6232);
  const png=Buffer.from(beltPNG,'base64'),idat=crypto.createHash('sha256');
  assert.equal(png.readUInt32BE(16),4096);
  assert.equal(png.readUInt32BE(20),1920);
  for(let offset=8;offset<png.length;){
    const length=png.readUInt32BE(offset),type=png.toString('ascii',offset+4,offset+8);
    if(type==='IDAT')idat.update(png.subarray(offset+8,offset+8+length));
    offset+=12+length;
  }
  assert.equal(idat.digest('hex'),'386a6d6183025c676e0efab09f0453d172c2e9f1750713ac47620180dacffc43');
  const texture=beltAtlas();
  assert.deepEqual(Array.from(texture.image.data),[255,128,0,255]);
  assert.equal(texture.colorSpace,T.NoColorSpace);
});

test('compact aperture paint changes only the named Titanium carrier and keeps all prior triangle data',()=>{
  // Validate the original atlas registration; the reflected corner transport
  // is covered against the installed candidate by docking-pocket-reflection.
  const before=meshes(assembledStation({finishBeltEdges:false,reflectDockingPocketHandedness:false}));
  const after=meshes(assembledStation({reflectDockingPocketHandedness:false}));
  assert.equal(before.length,after.length);
  assert.equal(triangleCount(before),triangleCount(after));
  assert.ok(after.length<180&&triangleCount(after)<500000);
  const affected=after.filter(o=>o.geometry.attributes.beltEdgeUv);
  assert.equal(affected.length,1);
  assert.equal(affected[0].name,'Docking ring / Titanium');
  for(const [i,a] of before.entries()){
    const b=after[i],g=a.geometry,h=b.geometry;
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    if(b!==affected[0]){
      assert.deepEqual(g.index.array,h.index.array);
      for(const attr of Object.keys(g.attributes))
        assert.deepEqual(g.attributes[attr].array,h.attributes[attr].array);
      continue;
    }
    assert.equal(h.attributes.position.count-g.attributes.position.count,48);
    assert.equal(h.index.count,g.index.count);
    // Vertex records are split only at the mask boundary. Their original
    // physical position, shading normal and earlier fields stay identical.
    for(const name of Object.keys(g.attributes)){
      const src=g.attributes[name],dst=h.attributes[name],size=src.itemSize;
      for(let j=0;j<g.index.count;j++){
        const i0=g.index.array[j]*size,i1=h.index.array[j]*size;
        for(let k=0;k<size;k++)assert.equal(src.array[i0+k],dst.array[i1+k]);
      }
    }
    // The engraving is cut before the gate shelf drops. Check registration
    // against that pattern, then require every installed corner to carry it.
    const pattern=assembledStation({finishDockingRootShelf:false,reflectDockingPocketHandedness:false}).getObjectByName(b.name).geometry;
    assert.deepEqual(h.index.array,pattern.index.array);
    const f=h.attributes.beltEdgeUv,p=pattern.attributes.position;
    assert.deepEqual(f.array,pattern.attributes.beltEdgeUv.array);
    let painted=0;
    for(let i=0;i<h.index.count;i+=3){
      const ids=Array.from(h.index.array.slice(i,i+3)),mask=ids.map(k=>f.getZ(k));
      assert.ok(mask.every(x=>x===mask[0]));
      if(mask[0]===0)continue;
      painted++;
      const v=f.getY(ids[0]),u=f.getX(ids[0]);
      const section=Math.floor((1-v)*12),course=u>=.5?'Ventral':'Dorsal';
      for(const id of ids){
        const expected=beltUV(p.getX(id),p.getY(id),p.getZ(id),section,course);
        assert.ok(Math.abs(f.getX(id)-expected[0])<1e-6&&Math.abs(f.getY(id)-expected[1])<1e-6);
      }
    }
    assert.equal(painted,6232);
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    b.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/dorsalTexel\.r/);
    assert.match(shader.fragmentShader,/dockCoverage/);
    assert.match(shader.fragmentShader,/diffuseColor.rgb\*=sampleBelt.r/);
    assert.match(shader.fragmentShader,/beltHeight=\.085\*/);
    assert.match(shader.fragmentShader,/if\(beltCoord.z>0\.5\)normal=beltNormal/);
    assert.ok(shader.uniforms.beltAtlas.value);
  }
  console.log({draws:after.length,triangles:triangleCount(after),paintedFaces:6232,splitCorners:48});
});

test('full export does not carry the compact-only edge finish',()=>{
  const full=meshes(assembledStation({fullDetail:true,finishBeltEdges:true}));
  assert.ok(full.every(o=>!o.geometry.attributes.beltEdgeUv&&!o.material.userData.beltEdgeFinish));
});
