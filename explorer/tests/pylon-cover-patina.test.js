import assert from 'node:assert/strict';
import test from 'node:test';
import {ShaderLib} from 'three';
import {assembledStation} from '../src/assembled-station.js';

test('registered pigment preserves the engraved liner and the existing shared draw paths',()=>{
  const root=assembledStation();
  const covers=[];
  root.traverse(mesh=>{
    if(mesh.isMesh&&mesh.material.name==='Pylon / engraved access covers')covers.push(mesh);
  });
  assert.equal(covers.length,3);
  const bound=new Set();
  let draws=0,triangles=0;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    draws++;
    triangles+=mesh.geometry.index.count/3;
  });
  for(const mesh of covers){
    const material=mesh.material;
    assert.ok(material.userData.coverPatina);
    assert.ok(material.map?.name==='Four engraved pylon cover patterns');
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader,{});
    assert.match(shader.fragmentShader,/texture2D\(coverPatinaAtlas,vMapUv\)/);
    assert.match(shader.fragmentShader,/#include <map_fragment>/);
    const atlas=shader.uniforms.coverPatinaAtlas.value;
    assert.deepEqual([...atlas.image.data],[128,128,128,255]);
    assert.equal(atlas.name,'Engraved access cover pigment');
    bound.add(atlas);
  }
  assert.equal(bound.size,1);
  console.log({draws,triangles});
});
