import test from 'node:test';
import assert from 'node:assert/strict';
import {station} from '../src/station.js';

function meshes(root){
  const result=[];
  root.traverse(mesh=>{if(mesh.isMesh)result.push(mesh);});
  return result;
}
function bytes(attribute){
  return Buffer.from(attribute.array.buffer,attribute.array.byteOffset,attribute.array.byteLength);
}

test('the compact coat changes exactly three local draws and preserves native topology',()=>{
  const old=meshes(station({finishReactorCastingPaint:false})),next=meshes(station());
  assert.equal(old.length,next.length);
  const painted=[];
  for(let i=0;i<old.length;i++){
    const a=old[i],b=next[i];
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    for(const attr of ['position','normal']){
      assert.ok(bytes(a.geometry.attributes[attr]).equals(bytes(b.geometry.attributes[attr])),a.name);
    }
    assert.ok(bytes(a.geometry.index).equals(bytes(b.geometry.index)),a.name);
    if(!b.material.userData.reactorPaint)continue;
    assert.equal(a.material.userData.reactorPaint,undefined);
    assert.match(b.name,/^Lower core and fusion reactor \/ (Titanium|Oxidized metal|Pale alloy)$/);
    const shader={
      vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'
    };
    b.material.onBeforeCompile(shader,null);
    assert.match(shader.fragmentShader,/vec3\(0.7,0.67,0.63\)/);
    assert.match(shader.fragmentShader,/vec3\(0.9,0.87,0.82\)/);
    assert.match(shader.fragmentShader,/vec3\(0.82,0.79,0.74\)/);
    assert.match(shader.fragmentShader,/reactorInsideGrille/);
    assert.match(shader.vertexShader,/reactorPaintPosition=position/);
    painted.push(b.material.name);
  }
  assert.deepEqual(painted.sort(),['Oxidized metal','Pale alloy','Titanium']);
});
