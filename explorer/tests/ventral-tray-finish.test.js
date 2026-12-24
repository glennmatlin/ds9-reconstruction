import {compactDraws} from './exterior-topology.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {ShaderLib} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';
import {collectVentralTrays,ventralTrayUV,ventralTrayAtlas} from '../src/ventral-tray-finish.js';
import {ventralTray115PNG as ventralTrayPNG} from '../src/ventral-tray115-map-data.js';

function meshes(model){
  const rows=[];
  model.updateWorldMatrix(true,true);
  model.traverse(o=>{if(o.isMesh)rows.push(o);});
  return rows;
}
test('both ventral families use exact source floor ownership and preserve dorsal atlas',()=>{
  // Validate the original atlas registration; the reflected corner transport
  // is covered against the installed candidate by docking-pocket-reflection.
  const stock=meshes(assembledStation({finishVentralTrays:false,reflectDockingPocketHandedness:false})),next=meshes(assembledStation({reflectDockingPocketHandedness:false}));
  assert.equal(stock.length,compactDraws);
  assert.equal(next.length,compactDraws);
  assert.equal(stock.reduce((n,o)=>n+o.geometry.index.count/3,0),next.reduce((n,o)=>n+o.geometry.index.count/3,0));
  assert.ok(next.reduce((n,o)=>n+o.geometry.index.count/3,0)<500000);
  for(let i=0;i<stock.length;i++){
    const a=stock[i],b=next[i];
    assert.equal(a.name,b.name);
    assert.equal(a.material.name,b.material.name);
    assert.equal(a.material.color.getHex(),b.material.color.getHex());
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
    for(const [name,attr] of Object.entries(a.geometry.attributes))assert.deepEqual(attr.array,b.geometry.attributes[name].array);
  }
  const selected=next.filter(o=>o.geometry.attributes.ventralTrayUv);
  assert.equal(selected.length,1);
  const mesh=selected[0],g=mesh.geometry,uv=g.attributes.ventralTrayUv,dorsal=g.attributes.dorsalTrayUv;
  assert.equal(mesh.name,'Docking ring / Bronze');
  assert.equal(next.filter(o=>o.material===mesh.material).length,1);
  const raw=collectVentralTrays(buildDocking(materials(),{previewArches:true,previewHinge:true,previewGrilles:true}));
  assert.equal(raw.size,1028);
  const p=g.attributes.position,ids=g.index.array;
  let count=0,dorsalCount=0;
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]],flags=tri.map(j=>uv.getX(j)>=0);
    assert(flags.every(v=>v===flags[0]));
    if(tri.every(j=>dorsal.getX(j)>=0))dorsalCount++;
    if(!flags[0])continue;
    count++;
    assert(tri.every(j=>dorsal.getX(j)<0));
    const j=tri[0],bearing=(Math.atan2(p.getZ(j),p.getX(j))*180/Math.PI+360)%360;
    const section=Math.floor(bearing/30);
    for(const id of tri){
      const expected=ventralTrayUV(p.getX(id),p.getY(id),p.getZ(id),section);
      assert(Math.abs(expected[0]-uv.getX(id))<1e-6);
      assert(Math.abs(expected[1]-uv.getY(id))<1e-6);
    }
  }
  assert.equal(count,1028);
  assert.equal(dorsalCount,1398);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  mesh.material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.dorsalTrayAtlas.value);
  assert.ok(shader.uniforms.ventralTrayAtlas.value);
  assert.match(shader.fragmentShader,/dorsalTrayCoord.x>=0.0/);
  assert.match(shader.fragmentShader,/ventralTrayCoord.x>=0.0/);
  assert.match(shader.fragmentShader,/ventralGradient=3.0/);
  console.log({draws:next.length,triangles:next.reduce((n,o)=>n+o.geometry.index.count/3,0),dorsalCount,ventralCount:count});
});
test('full-detail source ignores the compact ventral atlas and texture has the expected dimensions',()=>{
  const full=meshes(assembledStation({fullDetail:true,finishVentralTrays:true}));
  assert(full.every(o=>!o.geometry.attributes.ventralTrayUv));
  assert(full.every(o=>!o.material.userData.ventralTrayFinish));
  const png=Buffer.from(ventralTrayPNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[3072,1536]);
  const texture=ventralTrayAtlas();
  assert.deepEqual([...texture.image.data],[54,41,34,128]);
  assert.equal(texture.premultiplyAlpha,false);
});
