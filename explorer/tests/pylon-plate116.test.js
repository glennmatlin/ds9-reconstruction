import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ShaderLib} from 'three';
import {assembledStages} from '../src/assembled-station.js';
import {coverPlate116PNG,footPlate116PNG} from '../src/pylon-plate116-map-data.js';

function pylons(options){
  for(const {root,name} of assembledStages(options))if(name==='Pylons')return root;
  throw Error('Missing pylons');
}

test('the two signed upper plate fields compose only with the existing engraved and tagged foot shaders',t=>{
  for(const [png,dimensions,hash] of [
    [coverPlate116PNG,[1024,1664],'c5a99e57ac27d0323f6813848b6fbd3e7ef7c212419e1173d39c7a2a6204dcdd'],
    [footPlate116PNG,[1920,1024],'457d8b6e60a316254b9871ea9833bfa078f976361269257ad0100faf7fd5acc6']
  ]){
    const bytes=Buffer.from(png,'base64');
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],dimensions);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
  }
  const model=pylons(),maps=new Set(),counts={cover:0,foot:0};
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const material=mesh.material,cover=material.userData.coverPlate116Finish,foot=material.userData.pylonFoot116Finish;
    if(!cover&&!foot)return;
    assert.notEqual(cover,foot);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    let atlas;
    if(cover){
      counts.cover++;
      assert.equal(material.name,'Pylon / engraved access covers');
      assert.ok(material.userData.coverPatina);
      assert.equal(material.map.name,'Four engraved pylon cover patterns');
      assert.match(shader.fragmentShader,/texture2D\(coverPatinaAtlas,vMapUv\)/);
      assert.match(shader.fragmentShader,/texture2D\(coverPlate116Atlas,vMapUv\)/);
      atlas=shader.uniforms.coverPlate116Atlas.value;
    }else{
      counts.foot++;
      assert.equal(material.name,'Titanium');
      assert.ok(material.userData.pylonApronFinish);
      assert.ok(mesh.geometry.attributes.pylonApronTag);
      assert.match(shader.fragmentShader,/if\(apronBody>0.5\)\{[^}]+texture2D\(pylonApronAtlas,apronUv\)[^}]+texture2D\(pylonFoot116Atlas,apronUv\)/s);
      atlas=shader.uniforms.pylonFoot116Atlas.value;
    }
    assert.match(shader.fragmentShader,/128.0\/255.0/);
    assert.deepEqual([...atlas.image.data],[128,128,128,255]);
    maps.add(atlas);
  });
  assert.deepEqual(counts,{cover:3,foot:3});
  assert.equal(maps.size,2);
  t.diagnostic(JSON.stringify(counts));
});

test('native source paths bypass both upper pigment fields and the optional pocket detail retains the old engravings',()=>{
  const options={fullDetail:true,fitCoreCastings:false,finishReceivers:false};
  const native=pylons(options);
  native.traverse(mesh=>{
    if(!mesh.isMesh)return;
    assert.equal(mesh.material.userData.coverPlate116Finish,undefined);
    assert.equal(mesh.material.userData.pylonFoot116Finish,undefined);
  });
  const model=pylons({...options,browserPockets:true});
  let covers=0;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    assert.equal(mesh.material.userData.coverPlate116Finish,undefined);
    assert.equal(mesh.material.userData.pylonFoot116Finish,undefined);
    if(mesh.material.name!=='Pylon / engraved access covers')return;
    covers++;
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.coverPatinaAtlas);
    assert.equal(shader.uniforms.coverPlate116Atlas,undefined);
  });
  assert.equal(covers,3);
});
