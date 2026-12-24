import test from 'node:test';
import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';
import {collectHousingFaces,housingTriangleSignature} from '../src/grille-housing-faces.js';
import {hoodPNG as housingPNG} from '../src/grille-hood115-map-data.js';

function meshes(model){
  const result=[];
  model.updateWorldMatrix(true,true);
  model.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}
const counts={'Titanium':1512,'Pale alloy':1296,'Oxidized metal':1512};
const names=Object.keys(counts).map(s=>'Docking ring / '+s);
const total=items=>items.reduce((sum,o)=>sum+o.geometry.index.count/3,0);

test('all 54 double-sided housing castings use the registered atlas without changing grille or station triangles',()=>{
  const source=collectHousingFaces(buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true}));
  for(const [kind,faces] of source)assert.equal(faces.size,counts[kind]);
  const png=Buffer.from(housingPNG,'base64');
  assert.equal(png.readUInt32BE(16),1024);
  assert.equal(png.readUInt32BE(20),1024);
  assert.equal(createHash('sha256').update(png).digest('hex'),'5d9fddc110676f7586036483b5ddacae353d8695e3073fe2756e0096359b207e');
  const old=meshes(assembledStation({finishGrilleHousings:false})),next=meshes(assembledStation());
  assert.equal(old.length,compactDraws);assert.equal(next.length,compactDraws);
  assert.equal(total(next),compactTriangles);assert.equal(total(old),total(next));
  let touched=0,copies=0;
  for(const [index,a] of old.entries()){
    const b=next[index],g=a.geometry,h=b.geometry;
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    if(!names.includes(a.name)){
      assert.deepEqual(g.index.array,h.index.array);
      assert.deepEqual(Object.keys(g.attributes),Object.keys(h.attributes));
      for(const key of Object.keys(g.attributes))assert.deepEqual(g.attributes[key].array,h.attributes[key].array);
      continue;
    }
    assert.equal(g.index.count,h.index.count);
    copies+=h.attributes.position.count-g.attributes.position.count;
    const kind=a.material.name,remaining=new Map(source.get(kind));
    const uv=h.attributes.housingRoofUv;
    const baseline=Object.entries(g.attributes);
    for(let i=0;i<g.index.count;i+=3){
      const before=Array.from(g.index.array.slice(i,i+3)),after=Array.from(h.index.array.slice(i,i+3));
      const key=housingTriangleSignature(h,after),coords=remaining.get(key);
      if(coords)remaining.delete(key);
      for(const [j,v] of after.entries()){
        for(const [name,attribute] of baseline){
          const start=before[j]*attribute.itemSize,end=v*attribute.itemSize;
          for(let k=0;k<attribute.itemSize;k++)
            assert.equal(attribute.array[start+k],h.attributes[name].array[end+k],name+' '+kind);
        }
        const expected=coords?coords[j]:[0,0,0];
        assert.deepEqual([uv.getX(v),uv.getY(v),uv.getZ(v)],expected.map(Math.fround));
      }
      if(coords)touched++;
    }
    assert.equal(remaining.size,0);
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    b.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/housingRoofStrength/);
    assert.equal(shader.uniforms.housingRoofStrength,b.material.userData.housingRoofStrength);
    assert.match(shader.fragmentShader,/housingRoofCoord.z>0.5/);
    assert.match(shader.fragmentShader,/housingBump/);
    if(kind==='Titanium')assert.match(shader.fragmentShader,/beltCoord/);
    if(kind==='Oxidized metal'){
      assert.match(shader.fragmentShader,/rimGrilleCoord/);
      assert.match(shader.fragmentShader,/goldCastingMask/);
      assert.equal(shader.uniforms.goldCastingStrength,b.material.userData.goldCastingStrength);
    }
  }
  assert.equal(touched,4320);
  console.log({draws:next.length,triangles:total(next),mappedFaces:touched,splitCorners:copies});
});
