import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import test from 'node:test';
import {ShaderLib} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {buildDocking} from '../src/docking.js';
import {collectDorsalTrays,dorsalTrayUV,dorsalTrayAtlas} from '../src/dorsal-tray-finish.js';
import {dorsalTray114PNG as dorsalTrayPNG} from '../src/dorsal-tray114-map-data.js';

function meshes(model){
  const result=[];
  model.updateWorldMatrix(true,true);
  model.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}

test('dorsal tray finish is confined to all 54 original dorsal tray floors',()=>{
  // Validate the original atlas registration; the reflected corner transport
  // is covered against the installed candidate by docking-pocket-reflection.
  const stock=meshes(assembledStation({finishDorsalTrays:false,reflectDockingPocketHandedness:false}));
  const next=meshes(assembledStation({reflectDockingPocketHandedness:false}));
  assert.equal(stock.length,next.length);
  assert.equal(next.length,compactDraws);
  assert.equal(next.reduce((n,o)=>n+o.geometry.index.count/3,0),compactTriangles);
  for(let i=0;i<stock.length;i++){
    const a=stock[i],b=next[i];
    assert.equal(a.name,b.name);
    assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
    assert.equal(a.material.name,b.material.name);
    assert.equal(a.material.color.getHex(),b.material.color.getHex());
    assert.equal(a.material.metalness,b.material.metalness);
    assert.equal(a.material.roughness,b.material.roughness);
    assert.equal(a.castShadow,b.castShadow);
    assert.equal(a.receiveShadow,b.receiveShadow);
    assert.deepEqual(a.geometry.index.array,b.geometry.index.array);
    for(const [name,attribute] of Object.entries(a.geometry.attributes))
      assert.deepEqual(attribute.array,b.geometry.attributes[name].array);
  }
  const selected=next.filter(o=>o.geometry.attributes.dorsalTrayUv);
  assert.equal(selected.length,1);
  const mesh=selected[0],g=mesh.geometry;
  assert.equal(mesh.name,'Docking ring / Bronze');
  assert.equal(next.filter(o=>o.material===mesh.material).length,1);
  const raw=collectDorsalTrays(buildDocking(materials(),{previewArches:true,previewHinge:true}));
  assert.equal(raw.size,1398);
  const targets=new Map(raw),uv=g.attributes.dorsalTrayUv,ids=g.index.array;
  // Grade shifts are applied after UV tagging. Use the ungraded source
  // station as the exact face witness rather than comparing radial guesses.
  const bySection=new Map();
  for(let i=0;i<ids.length;i+=3){
    const tri=[ids[i],ids[i+1],ids[i+2]];
    const flags=tri.map(j=>uv.getX(j)>=0);
    assert(flags.every(f=>f===flags[0]),'mixed floor face mask');
    if(!flags[0])continue;
    const p=g.attributes.position,j=tri[0];
    const bearing=(Math.atan2(p.getZ(j),p.getX(j))*180/Math.PI+360)%360;
    const sector=Math.floor(bearing/30);
    bySection.set(sector,(bySection.get(sector)??0)+1);
    // The geometry is graded after tagging, but its radius and bearing are
    // unchanged; each per-section atlas coordinate must agree.
    for(const id of tri){
      const expected=dorsalTrayUV(p.getX(id),p.getY(id),p.getZ(id),sector);
      assert(Math.abs(uv.getX(id)-expected[0])<1e-6);
      assert(Math.abs(uv.getY(id)-expected[1])<1e-6);
    }
  }
  const counts=new Map();
  for(const sector of targets.values())counts.set(sector,(counts.get(sector)??0)+1);
  assert.deepEqual(bySection,counts);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  mesh.material.onBeforeCompile(shader);
  assert.ok(shader.uniforms.dorsalTrayAtlas.value);
  assert.match(shader.vertexShader,/attribute vec2 dorsalTrayUv/);
  assert.match(shader.fragmentShader,/dorsalTrayCoord.x>=0.0/);
  assert.match(shader.fragmentShader,/diffuseColor.rgb=trayTexel.rgb/);
  assert.match(shader.fragmentShader,/trayGradient=2.82/);
});

test('full geometry and exporter do not use browser-only tray atlases',()=>{
  const full=meshes(assembledStation({fullDetail:true,finishDorsalTrays:true}));
  assert(full.every(o=>!o.geometry.attributes.dorsalTrayUv));
  assert(full.every(o=>!o.material.userData.dorsalTrayFinish));
});

test('the delayed texture upload reserves the actual atlas dimensions',()=>{
  const png=Buffer.from(dorsalTrayPNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[4096,1536]);
  const texture=dorsalTrayAtlas();
  assert.equal(texture.image.width,1);
  assert.equal(texture.image.height,1);
  assert.deepEqual([...texture.image.data],[70,35,16,128]);
  assert.equal(texture.premultiplyAlpha,false);
  assert.equal(texture.flipY,true);
  texture.dispose();
});
