import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {receiver118PNG} from '../src/primary-receiver118-map-data.js';
import {Raycaster,ShaderLib,Vector3} from 'three';
import {station} from '../src/station.js';
import {primaryReceiverFace} from '../src/primary-receiver-finish.js';

const control=station({finishPrimaryReceiverMetal:false}),candidate=station();
const materials=['Titanium','Pale alloy','Recess'];
const expected={'Titanium':80,'Pale alloy':80,'Recess':40};
function meshes(root){const result=[];root.traverse(o=>{if(o.isMesh)result.push(o);});return result;}

test('only the original three receiver face families receive physical paint and no geometry or draw changes',t=>{
  const before=meshes(control),after=meshes(candidate);
  assert.equal(before.length,after.length);
  let triangles=0,changed=0;
  for(const [i,obj] of after.entries()){
    const old=before[i],g=obj.geometry;
    assert.equal(obj.name,old.name);assert.equal(obj.material.name,old.material.name);
    assert.deepEqual(obj.position.toArray(),old.position.toArray());
    assert.deepEqual(obj.quaternion.toArray(),old.quaternion.toArray());
    assert.deepEqual(g.index.array,old.geometry.index.array);
    for(const [name,attribute] of Object.entries(old.geometry.attributes))
      assert.deepEqual(g.attributes[name].array,attribute.array);
    triangles+=g.index.count/3;
    if(!g.attributes.primaryReceiverKind){
      assert.equal(obj.material.userData.primaryReceiverFinish,undefined);
      assert.ok(obj.material.color.equals(old.material.color));
      assert.equal(obj.material.roughness,old.material.roughness);
      assert.equal(obj.material.metalness,old.material.metalness);
      continue;
    }
    changed++;
    assert.ok(obj.name.startsWith('Docking ring / '));
    const name=obj.material.name,p=g.attributes.position,tag=g.attributes.primaryReceiverKind,index=g.index.array;
    assert.ok(materials.includes(name));
    const counts=[0,0,0];
    for(let j=0;j<index.length;j+=3){
      const ids=index.subarray(j,j+3),points=Array.from(ids,id=>[p.getX(id),p.getY(id),p.getZ(id)]);
      const face=primaryReceiverFace(name,points);
      for(const id of ids)assert.equal(tag.getX(id),face?.kind??0);
      if(face)counts[face.port]++;
    }
    assert.deepEqual(counts,[expected[name],expected[name],expected[name]]);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    obj.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/primaryReceiverWeight=smoothstep\(3.60,4.20,primaryReceiverRadius/);
    assert.match(shader.fragmentShader,/roughnessFactor=mix\(roughnessFactor,primaryReceiverSleeve/);
    assert.match(shader.fragmentShader,/metalnessFactor=mix\(metalnessFactor,primaryReceiverSleeve/);
    assert.ok(!shader.fragmentShader.includes('totalEmissiveRadiance += primaryReceiver'));
    assert.equal(obj.material.userData.primaryReceiverFinish,true);
    if(name==='Recess'){
      assert.equal(obj.material.userData.primaryReceiverSeal118,true);
      assert.match(shader.fragmentShader,/primaryReceiverTag>2.5&&receiverSealR>4.37&&receiverSealR<4.98&&receiverSealQ.y>-.22/);
      assert.match(shader.fragmentShader,/receiverSealTexel.r\*\(255.0\/224.0\)/);
      assert.match(shader.fragmentShader,/receiverSealGradient=.12/);
      const texture=shader.uniforms.receiverSealAtlas.value;
      assert.deepEqual([...texture.image.data],[224,128,0,255]);
    }else{
      assert.equal(obj.material.userData.primaryReceiverSeal118,undefined);
      assert.equal(shader.uniforms.receiverSealAtlas,undefined);
    }
  }
  assert.equal(changed,3);assert.ok(after.length<180&&triangles<500000);
  t.diagnostic(JSON.stringify({draws:after.length,triangles,changed}));
});

test('all three finished bores retain the ochre ring, seal plane and clear passage rays',()=>{
  const ray=new Raycaster();candidate.updateMatrixWorld(true);
  for(const angle of [0,120,240].map(a=>a*Math.PI/180)){
    const out=new Vector3(Math.cos(angle),0,Math.sin(angle));
    const side=new Vector3(-Math.sin(angle),0,Math.cos(angle));
    for(let i=0;i<24;i++)for(const radius of [2.08,3.62,4.66,6.735,7.015]){
      const t=2*Math.PI*(i+.21)/24;
      const start=out.clone().multiplyScalar(730).addScaledVector(side,radius*Math.cos(t));
      start.y=1.92+radius*Math.sin(t);ray.set(start,out.clone().negate());
      const hit=ray.intersectObject(candidate,true)[0];assert.ok(hit);
      const radial=Math.hypot(hit.point.x,hit.point.z);
      assert.ok(radius<6.855?radial<675.08:Math.abs(radial-677.65)<.003);
      if(radius===3.62)assert.equal(hit.object.material.name,'Docking receiver / Ochre');
      if(radius===4.66){
        assert.equal(hit.object.material.name,'Recess');
        const g=hit.object.geometry;
        for(let j=0;j<3;j++)assert.equal(g.attributes.primaryReceiverKind.getX(g.index.getX(3*hit.faceIndex+j)),3);
      }
    }
  }
});

test('the full-detail Blender intake retains original stock even when the compact finish is requested',()=>{
  const model=station({fullDetail:true,finishPrimaryReceiverMetal:true});
  for(const mesh of meshes(model)){
    assert.equal(mesh.geometry.attributes.primaryReceiverKind,undefined);
    assert.equal(mesh.material.userData.primaryReceiverFinish,undefined);
    assert.equal(mesh.material.userData.primaryReceiverSeal118,undefined);
  }
});

test('the seven machined interruptions match their signed chart and the existing physical visibility',t=>{
  const png=Buffer.from(receiver118PNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[512,512]);
  assert.equal(createHash('sha256').update(png).digest('hex'),'70f645cb15eb6c4d6252981df565981c722b4d84022a1b708d742237dadca421');
  const ray=new Raycaster();candidate.updateMatrixWorld(true);
  let exposed=0,occluded=0;
  for(const bearing of [0,120,240].map(a=>a*Math.PI/180)){
    const axis=new Vector3(Math.cos(bearing),0,Math.sin(bearing));
    const side=new Vector3(-Math.sin(bearing),0,Math.cos(bearing));
    for(const angle of [-90,-60,-30,0,30,60,90].map(a=>a*Math.PI/180)){
      const u=4.54*Math.sin(angle),h=4.54*Math.cos(angle);
      const origin=axis.clone().multiplyScalar(730).addScaledVector(side,u);
      origin.y=1.92+h;ray.set(origin,axis.clone().negate());
      const first=ray.intersectObject(candidate,true)[0];assert.ok(first);
      const g=first.object.geometry,tag=g.attributes.primaryReceiverKind;
      const kind=tag?.getX(g.index.getX(3*first.faceIndex));
      if(angle===0){
        assert.notEqual(kind,3,'The existing upper fitting occludes the top interruption');
        occluded++;
      }else{
        assert.equal(first.object.material.name,'Recess');assert.equal(kind,3);
        assert.ok(Math.abs(Math.hypot(first.point.x,first.point.z)-674.899)<.025);
        exposed++;
      }
    }
  }
  assert.equal(exposed,18);assert.equal(occluded,3);
  t.diagnostic(JSON.stringify({exposed,occluded}));
});
