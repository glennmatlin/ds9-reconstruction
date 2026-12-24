import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ShaderLib} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {station} from '../src/station.js';
import {hatchPNG,hatchSHA256,hatchDimensions} from '../src/pylon-hatch-map-data.js';

function meshes(root){
  const result=[];
  root.traverse(o=>{if(o.isMesh)result.push(o);});
  return result;
}

test('the compact upper land map retains its byte identity',()=>{
  const bytes=Buffer.from(hatchPNG,'base64');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hatchSHA256);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],hatchDimensions);
});

test('only existing upper land triangles receive the shared field',()=>{
  const before=meshes(assembledStation({finishPylonHatch:false}));
  const after=meshes(assembledStation());
  assert.equal(before.length,after.length);
  let changed=0;
  for(const [i,mesh] of after.entries()){
    const old=before[i],g=mesh.geometry;
    assert.equal(mesh.name,old.name);
    assert.equal(mesh.material.name,old.material.name);
    assert.deepEqual(mesh.position.toArray(),old.position.toArray());
    assert.deepEqual(mesh.quaternion.toArray(),old.quaternion.toArray());
    assert.deepEqual(g.index.array,old.geometry.index.array);
    for(const [name,attribute] of Object.entries(old.geometry.attributes))
      assert.deepEqual(g.attributes[name].array,attribute.array);
    if(!mesh.material.userData.pylonHatchFinish){
      assert.ok(!g.hasAttribute('pylonHatchTag'));
      continue;
    }
    changed++;
    assert.match(mesh.name,/^Docking pylon axis [123] \/ Titanium$/);
    const tags=g.attributes.pylonHatchTag.array,p=g.attributes.position;
    let selected=0;
    for(let j=0;j<g.index.count;j+=3){
      const ids=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
      assert.ok(ids.every(id=>tags[id]===tags[ids[0]]));
      if(!tags[ids[0]])continue;
      selected++;
      const y=ids.map(id=>p.getY(id));
      assert.ok(Math.min(...y)>0&&Math.max(...y)>=41&&Math.min(...y)<=129);
    }
    assert.equal(selected,96);
    const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/hatchUv=vec2\(0.5-position.z\/160.0,position.y\/140.0\)/);
    assert.match(shader.fragmentShader,/pylonHatchAtlas/);
    assert.match(shader.fragmentShader,/hatchPerturb/);
    assert.match(shader.fragmentShader,/pointedMask/);
    assert.match(shader.fragmentShader,/pylonApronAtlas/);
    assert.equal(shader.uniforms.pylonHatchAtlas.value.name,'Pylon / bordered etched land');
  }
  assert.equal(changed,3);
});

test('the native exporter retains its earlier materials and geometry',()=>{
  const full=station({fullDetail:true});
  assert.ok(meshes(full).every(o=>!o.geometry.hasAttribute('pylonHatchTag')));
});
