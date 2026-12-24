import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {ShaderLib} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {station} from '../src/station.js';
import {apronMapDimensions,apronMapPNG,apronMapSHA256} from '../src/pylon-apron-map-data.js';

const meshes=root=>{
  const out=[];root.traverse(o=>{if(o.isMesh)out.push(o);});
  return out;
};

test('the compact station pigment map retains its byte identity',()=>{
  const data=Buffer.from(apronMapPNG,'base64');
  assert.equal(createHash('sha256').update(data).digest('hex'),apronMapSHA256);
  assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],apronMapDimensions);
});

test('only the exposed apron carriers get the signed metric pigment and the pointed cover shader survives',()=>{
  const prior=meshes(assembledStation({finishPylonApron:false})),next=meshes(assembledStation());
  assert.equal(prior.length,compactDraws);assert.equal(next.length,compactDraws);
  assert.equal(next.reduce((n,o)=>n+o.geometry.index.count/3,0),compactTriangles);
  let count=0;
  for(const [i,mesh] of next.entries()){
    const base=prior[i],g=mesh.geometry;
    assert.equal(mesh.name,base.name);
    assert.equal(mesh.material.name,base.material.name);
    assert.deepEqual(mesh.position.toArray(),base.position.toArray());
    assert.deepEqual(mesh.quaternion.toArray(),base.quaternion.toArray());
    assert.deepEqual(g.index.array,base.geometry.index.array);
    for(const [name,attribute] of Object.entries(base.geometry.attributes))
      assert.deepEqual(g.attributes[name].array,attribute.array);
    if(!mesh.material.userData.pylonApronFinish){
      assert.ok(!g.hasAttribute('pylonApronTag'));
      continue;
    }
    count++;
    assert.match(mesh.name,/^Docking pylon axis [123] \/ Titanium$/);
    const tags=g.attributes.pylonApronTag.array;
    const p=g.attributes.position;
    let selected=0;
    for(let j=0;j<g.index.count;j+=3){
      const ids=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
      assert.ok(ids.every(id=>tags[id]===tags[ids[0]]));
      if(!tags[ids[0]])continue;
      selected++;
      const h=ids.map(id=>Math.abs(p.getY(id)));
      assert.ok(Math.max(...h)>=19&&Math.min(...h)<=64);
    }
    assert.equal(selected,144);
    const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/apronUv=vec2\(0.5-position.z\/240.0,0.5\+position.y\/128.0\)/);
    assert.match(shader.fragmentShader,/diffuseColor.rgb\*=gain/);
    assert.match(shader.fragmentShader,/pointedMask/);
    assert.equal(shader.uniforms.pylonApronAtlas.value.name,'Pylon / measured apron joints');
  }
  assert.equal(count,3);
});

test('the native full export remains unaffected',()=>{
  const full=station({fullDetail:true});
  assert.ok(meshes(full).every(o=>!o.geometry.hasAttribute('pylonApronTag')));
});
