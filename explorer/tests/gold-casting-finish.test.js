import assert from 'node:assert/strict';
import test from 'node:test';
import {assembledStation} from '../src/assembled-station.js';

function records(root){
  const meshes=[];
  root.traverse(m=>{if(m.isMesh){
    meshes.push(m);
  }});
  return meshes;
}
test('the registered gold casting paint preserves every draw and triangle corner',()=>{
  const old=records(assembledStation({finishGoldCastings:false}));
  const next=records(assembledStation({finishGoldCastings:true}));
  assert.deepEqual(old.map(m=>m.name),next.map(m=>m.name));
  let triangles=0,painted=0;
  for(const [i,prior] of old.entries()){
    const name=prior.name,m=next[i],a=prior.geometry,b=m.geometry;
    triangles+=a.index.count/3;
    assert.deepEqual(b.index.array,a.index.array);
    for(const [key,attr] of Object.entries(a.attributes))assert.deepEqual(b.attributes[key].array,attr.array);
    const mask=b.attributes.goldCastingTag;
    if(!mask)continue;
    const marked=b.index.array.filter(i=>mask.getX(i)>0).length/3;
    painted+=marked;
    assert.ok(marked===6960||marked===3360, name+' '+marked);
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <normal_fragment_maps>'};
    m.material.onBeforeCompile(shader,{});
    assert.equal(shader.uniforms.goldCastingStrength.value,1);
    assert.match(shader.fragmentShader,/goldCastingMask\*goldCastingStrength/);
    if(m.material.name==='Oxidized metal')assert.match(shader.fragmentShader,/grilleFace/);
  }
  assert.equal(painted,10320);
  console.log({draws:old.length,triangles,painted});
});
