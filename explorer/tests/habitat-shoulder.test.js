import {compactDraws} from './exterior-topology.js';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import * as T from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {shoulderFace} from '../src/habitat-shoulder-finish.js';
import {habitatShoulderPNG as updatedShoulderPNG} from '../src/habitat-shoulder113-map-data.js';

const name='Habitat ring / Titanium';

function meshes(root){
  const result=[];
  root.traverse(obj=>{if(obj.isMesh)result.push(obj);});
  return result;
}

function point(geo,id){
  return new T.Vector3().fromBufferAttribute(geo.attributes.position,id).toArray();
}

test('same exactly selected sloping faces and metric field in the compact station',t=>{
  const control=assembledStation({finishHabitatCaps:false});
  const candidate=assembledStation();
  const before=meshes(control),after=meshes(candidate);
  assert.equal(before.length,compactDraws);
  assert.equal(after.length,compactDraws);
  let total=0;
  for(const [i,obj] of after.entries()){
    const a=before[i];
    assert.equal(obj.name,a.name);
    assert.deepEqual(obj.matrixWorld.toArray(),a.matrixWorld.toArray());
    const g=obj.geometry,old=a.geometry;
    assert.equal(g.index.count,old.index.count);
    total+=g.index.count/3;
    if(obj.name!==name)assert.equal(g.attributes.shoulderMask,undefined);
    // Reindexing is permitted only to separate per-face masks and UV wraps.
    for(const attribute of ['position','normal']){
      const x=old.attributes[attribute],y=g.attributes[attribute];
      const xIds=old.index.array,yIds=g.index.array;
      for(let j=0;j<xIds.length;j++){
        for(let k=0;k<3;k++){
          if(x.array[xIds[j]*3+k]!==y.array[yIds[j]*3+k])
            assert.fail(obj.name+' changed '+attribute+' at index '+j);
        }
      }
    }
  }
  assert.ok(total<500000);
  const ring=candidate.getObjectByName('Habitat ring').getObjectByName(name),geo=ring.geometry;
  const {shoulderMask,shoulderUV,capKind}=geo.attributes;
  const populations=[0,0,0,0];
  for(let i=0;i<geo.index.count;i+=3){
    const ids=[0,1,2].map(j=>geo.index.getX(i+j));
    const points=ids.map(id=>point(geo,id));
    const face=shoulderFace(points),active=ids.map(id=>shoulderMask.getX(id));
    assert.ok(active.every(mask=>mask===Number(Boolean(face))));
    if(!face)continue;
    populations[(face.sign>0?0:2)+face.section]++;
    for(const [j,id] of ids.entries()){
      assert.equal(capKind.getX(id),0);
      const branch=(shoulderUV.getX(id)-face.coords[j][0])/6;
      assert.ok(Math.abs(branch-Math.round(branch))<1e-6);
      assert.ok(Math.abs(shoulderUV.getY(id)-face.coords[j][1])<1e-6);
    }
  }
  assert.deepEqual(populations,[288,288,288,288]);
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  ring.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.shoulderMap.value.name,'Habitat shoulder closure impressions');
  assert.equal(shader.uniforms.habitatCapMap.value.name,'Habitat cap pigment and relief');
  assert.match(shader.fragmentShader,/if\(shoulderFaceMask>\.5\)diffuseColor\.rgb/);
  assert.match(shader.fragmentShader,/normal=shoulderPerturb/);
  assert.doesNotMatch(shader.fragmentShader,/shoulder.*emissive/i);
  t.diagnostic(JSON.stringify({carrier:populations,draws:after.length,triangles:total}));
});

test('geometry outside the two actual sloping profile courses is excluded',()=>{
  const outward=[[276.56,20.7,0],[282.56,17,0],
    [282.56*Math.cos(.01),17,-282.56*Math.sin(.01)]];
  const oriented=shoulderFace(outward)?outward:outward.toReversed();
  assert.ok(shoulderFace(oriented));
  assert.equal(shoulderFace(oriented.toReversed()),null);
  assert.equal(shoulderFace(oriented.map(([x,y,z])=>[x,y-1,z])),null);
  assert.equal(shoulderFace(oriented.map(([x,,z])=>[x,20.7,z])),null);
});



test('the revised dorsal shoulder map has the independently measured source identity',()=>{
  const bytes=Buffer.from(updatedShoulderPNG,'base64');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'d3baeb87d05395aca414cdb545c4163e857795fc9a475a2a72b297d3765c3020');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[4096,1024]);
});
