import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {Raycaster,ShaderLib,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import {frontApronPNG} from '../src/pylon-apron113-map-data.js';
import {serviceGrillePNG} from '../src/pylon-service113-map-data.js';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

test('the embedded front and service relief maps retain their authored byte identity',()=>{
  const front=Buffer.from(frontApronPNG,'base64'),service=Buffer.from(serviceGrillePNG,'base64');
  assert.equal(digest(front),'e58edb1921eceff2465ec5dd3f46d4d63a817ccb094bfa25d41723f7ed69db9c');
  assert.deepEqual([front.readUInt32BE(16),front.readUInt32BE(20)],[768,2560]);
  assert.equal(digest(service),'41f1e9b26f8d31af4795c0fe78e4e2a32d25f56a48a763152be7db88fe30bec4');
  assert.deepEqual([service.readUInt32BE(16),service.readUInt32BE(20)],[1024,1024]);
});

test('every service witness lands on the actual compact base or stepped carrier on all twelve faces',()=>{
  const model=buildPylons(materials(),{pocketDetail:'preview',fitRootCladding:true});
  model.updateMatrixWorld(true);
  const c=Math.cos(16*Math.PI/180),s=Math.sin(16*Math.PI/180),ray=new Raycaster();
  const sites=[[-12,4],[-12,-4],[12,4],[12,-4],[0,0],[0,4],[0,-4],[-3.4,12.6],[4.2,11.8],[4.2,14.45],[4.2,17.1],[-7.3,17.5]];
  let count=0;
  for(const axis of model.children)for(const blade of axis.children){
    for(const side of [-1,1])for(const [u,v] of sites){
      const x=573+c*u-s*v,y=220.56+s*u+c*v;
      const start=new Vector3(x,y,side*80).applyMatrix4(blade.matrixWorld);
      ray.set(start,new Vector3(0,0,-side).transformDirection(blade.matrixWorld));
      const first=ray.intersectObject(blade,true)[0];
      assert.ok(first&&['Pallet base step','Pallet base cover'].includes(first.object.name));
      assert.ok(Math.abs(blade.worldToLocal(first.point.clone()).z)>19.55);
      assert.ok(Math.abs(first.face.normal.z)>.60);
      count++;
    }
  }
  assert.equal(count,144);
  const assembled=assembledStation();let painted=0;
  for(const axis of assembled.getObjectByName('Pylons').children)for(const mesh of axis.children){
    if(!mesh.material.userData.frontApronFinish)continue;
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/vec2\(\.5-frontApronPoint.z\/48.0,\(frontApronH-18.0\)\/160.0\)/);
    assert.ok(shader.uniforms.frontApronAtlas.value);
    if(['Titanium','Oxidized metal'].includes(mesh.material.name)){
      assert.ok(mesh.material.userData.pylonServiceFinish);
      assert.match(shader.fragmentShader,/serviceMask=serviceTexel.a\*step\(19.55,abs\(serviceGrillePoint.z\)\)/);
      assert.ok(shader.uniforms.serviceGrilleMap.value);
    }
    painted++;
  }
  assert.equal(painted,9);
});
