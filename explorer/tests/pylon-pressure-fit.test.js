import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Ray,Raycaster,ShaderLib,Triangle,Vector3} from 'three';
import {buildPylons} from '../src/pylons.js';
import {assembledStation} from '../src/assembled-station.js';
import {fittedRadius} from '../src/pylon-pressure-fit.js';
import {materials} from '../src/station.js';

// Independent values from the existing native scalar fit at the browser's
// original pressure positions. Include the near-foot crest and fixed datum.
test('the compact radial law matches the native fit and retains the protected boundary',()=>{
  const native=[[694.193115234375,47.7781982421875,667.5248220575763],
    [699,40,677.4899221442174],[682.8,65,667.4710703381455],
    [675,90,665.3281852485322],[660,120,654.6753388097995],
    [652,45,652],[700,18.4,700],[640,160,640],[699,175.1,699],
    [670.1,155.6,668.570148023881]];
  for(const [x,y,expected] of native)assert.ok(Math.abs(fittedRadius(x,y)-expected)<1e-8);
});

const model=buildPylons(materials(),{pocketDetail:'preview',fitRootCladding:true});
model.updateMatrixWorld(true);
const blade=model.getObjectByName('Upper docking pylon 1');
const pressure=blade.getObjectByName('Tapered curved hull');
const ray=new Raycaster(),inward=new Vector3(-1,0,0);
function fromMesh(mesh){
  const {index,attributes:{position}}=mesh.geometry;
  return Array.from({length:index.count/3},(_,i)=>{
    const points=[0,1,2].map(j=>new Vector3().fromBufferAttribute(position,index.getX(3*i+j)));
    return {triangle:new Triangle(...points),box:new Box3().setFromPoints(points),points};
  });
}
const segment=new Ray(),direction=new Vector3(),hit=new Vector3();
function crosses(a,b){
  for(let i=0;i<3;i++){
    const p=a.points[i],q=a.points[(i+1)%3],length=direction.subVectors(q,p).length();
    if(length<1e-9)continue;
    segment.set(p,direction.divideScalar(length));
    const point=segment.intersectTriangle(...b.points,false,hit);
    if(point&&point.distanceTo(p)<=length+1e-7)return true;
  }
  return false;
}
const contacts=(a,b)=>a.reduce((sum,x)=>sum+b.filter(y=>x.box.intersectsBox(y.box)&&
  (crosses(x,y)||crosses(y,x))).length,0);
function lifted(triangles){
  return triangles.map(({points})=>{
    const next=points.map(p=>p.clone().add(new Vector3(10,0,0)));
    return {points:next,box:new Box3().setFromPoints(next),triangle:new Triangle(...next)};
  });
}

test('each fitted rack pitch and both retained compact conduit ends contact their pressure carrier',()=>{
  // Both mirrored halves on the three axes share the exact local geometry.
  const source=fromMesh(pressure);
  const racks=blade.children.filter(o=>o.name==='Paired pylon rack');
  assert.equal(racks.length,2);
  for(const rack of racks){
    const triangles=fromMesh(rack),{position}=rack.geometry.attributes;
    for(let pitch=0;pitch<60;pitch++)assert.ok(contacts(triangles.slice(pitch*4,pitch*4+4),source)>0);
    assert.equal(contacts(lifted(triangles),source),0);
    for(let i=0;i<position.count;i++){
      const p=new Vector3().fromBufferAttribute(position,i),phase=(p.y-46.5)/1.66;
      const crest=Math.abs(phase-Math.round(phase))>.002;
      ray.set(new Vector3(740,p.y,p.z),inward);
      const surface=ray.intersectObject(pressure,false)[0];
      assert.ok(surface);
      assert.ok(Math.abs(p.x-surface.point.x-(crest?.33:-.39))<.0001);
    }
  }
  const slot=blade.children.filter(o=>o.name==='Central recessed conduit').find(o=>o.geometry.attributes.position.getX(0)>600);
  const slotTriangles=fromMesh(slot);
  // The last two triangles are the retained terminal returns. The actual
  // pressure surface between them carries the measured dark field.
  for(const fold of slotTriangles.slice(-2))assert.ok(contacts([fold],source)>0);
  assert.equal(contacts(lifted(slotTriangles.slice(-2)),source),0);
  for(const z of [-.59,-.30,0,.30,.59])for(let pitch=0;pitch<60;pitch++){
    const y=46.5+(pitch+.5)*1.66;
    ray.set(new Vector3(740,y,z),inward);
    const first=ray.intersectObject(blade,true)[0];
    assert.equal(first.object,pressure);
    const x=first.point.x;
    assert.ok(x+.225*y+.232*Math.max(y-135,0)>=676);
    assert.ok(first.face.normal.x>.5);
  }
  const assembled=assembledStation();
  for(const axis of assembled.getObjectByName('Pylons').children){
    const metal=axis.children.find(o=>o.material.name==='Titanium').material;
    assert.ok(metal.userData.pylonSlotFinish);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    metal.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/step\(46.5,pylonSlotH\)\*step\(pylonSlotH,146.1\)/);
    assert.match(shader.fragmentShader,/smoothstep\(.58,.60,abs\(pylonSlotPoint.z\)\)/);
    assert.match(shader.fragmentShader,/pylonSlotDepth=-.01\*pylonSlotMask/);
  }
  for(const axis of model.children)for(const half of axis.children){
    const actual=half.children.filter(o=>o.name==='Paired pylon rack');
    assert.deepEqual(actual.map(o=>o.geometry),racks.map(o=>o.geometry));
    const matching=half.children.find(o=>o.name===slot.name&&o.geometry.attributes.position.getX(0)>600);
    assert.equal(matching.geometry,slot.geometry);
  }
});

test('the rack shoulder lips mount on actual pressure and terminate at the narrow slot',t=>{
  const source=fromMesh(pressure);
  const stock=buildPylons(materials(),{pocketDetail:'preview'}).getObjectByName(blade.name);
  const before=stock.children.filter(o=>o.name==='Rack shoulder');
  const after=blade.children.filter(o=>o.name==='Rack shoulder');
  assert.equal(after.length,4);
  const bearings=[];
  for(const [n,mesh] of after.entries()){
    const {index,attributes:{position:p}}=mesh.geometry;
    const previous=before[n].geometry.attributes.position;
    assert.deepEqual(index.array,before[n].geometry.index.array);
    assert.equal(p.count,previous.count);
    const triangles=fromMesh(mesh),bearing=contacts(triangles,source);
    assert.ok(bearing>0);
    assert.equal(contacts(lifted(triangles),source),0);
    bearings.push(bearing);
    for(let i=0;i<p.count;i+=2){
      const outer=Math.abs(previous.getZ(i))>Math.abs(previous.getZ(i+1))?i:i+1;
      const inner=outer===i?i+1:i;
      const y=p.getY(outer),z=p.getZ(outer);
      assert.equal(y,previous.getY(outer));
      assert.equal(z,previous.getZ(outer));
      ray.set(new Vector3(740,y,z),inward);
      const hit=ray.intersectObject(pressure,false)[0];
      assert.ok(hit&&Math.abs(p.getX(outer)-hit.point.x+.075)<.0001);
      const width=y===45?.54:y===46.5?.60:Math.abs(previous.getZ(inner));
      assert.ok(Math.abs(Math.abs(p.getZ(inner))-width)<.0001);
      assert.ok(Math.abs(p.getY(inner)-(y===46.5?46.45:y))<.0001);
      assert.ok(Math.abs(p.getX(inner)-fittedRadius(previous.getX(inner),y))<.0001);
    }
  }
  for(const y of [42,43,44,45,45.9])for(const z of [-1.05,-.8,.8,1.05]){
    ray.set(new Vector3(740,y,z),inward);
    assert.equal(ray.intersectObject(blade,true)[0].object.name,'Rack shoulder');
  }
  const slot=blade.children.find(o=>o.name==='Central recessed conduit'&&o.geometry.attributes.position.getX(0)>600);
  for(const y of [42,43,44,45,45.9]){
    ray.set(new Vector3(740,y,0),inward);
    assert.equal(ray.intersectObject(blade,true)[0].object,slot);
  }
  let repeats=0;
  for(const axis of model.children)for(const half of axis.children){
    const copies=half.children.filter(o=>o.name==='Rack shoulder');
    assert.deepEqual(copies.map(o=>o.geometry),after.map(o=>o.geometry));
    repeats+=copies.length;
  }
  assert.equal(repeats,24);
  t.diagnostic(JSON.stringify({bearings,allSheets:repeats,detached:0}));
});

test('the fitted longitudinal rails retain both embedded edge returns',()=>{
  const point=new Vector3(),end=new Vector3();
  let count=0,minimum=Infinity;
  for(const rail of blade.children.filter(o=>o.name==='Raised longitudinal rail')){
    const {position}=rail.geometry.attributes;
    for(let j=0;j<position.count-5;j+=5)for(const edge of [0,4])for(const f of [0,.25,.5,.75,1]){
      point.fromBufferAttribute(position,j+edge).lerp(end.fromBufferAttribute(position,j+edge+5),f);
      const side=Math.sign(point.z);
      ray.set(new Vector3(point.x,point.y,side*90),new Vector3(0,0,-side));
      const surface=ray.intersectObject(pressure,false)[0];
      assert.ok(surface);
      minimum=Math.min(minimum,Math.abs(surface.point.z)-Math.abs(point.z));
      count++;
    }
  }
  assert.equal(count,1820);
  assert.ok(minimum>.10,'rail return lost its overlap');
});


test('the five new pressure groove rows and their existing guides share the native radial profile',()=>{
  const rows=[[113.25,1.207212,1.931539,.14],[118.875,1.182339,1.891742,.18],
    [124.5,1.160206,1.856330,.24],[130.125,1.140861,1.825377,.38],[135.75,1.124347,1.798956,.80]];
  const p=pressure.geometry.attributes.position;let samples=0;
  for(const [height,center,shoulder,rise] of rows){
    const base=653.559326+(645.102905-653.559326)*(height-107.625)/33.75;
    for(let i=0;i<p.count;i++){
      if(p.getY(i)!==height||p.getX(i)<=635)continue;
      const z=Math.abs(p.getZ(i)),expected=Math.abs(z-center)<.0001?base:Math.abs(z-shoulder)<.0001?base+rise:null;
      if(expected===null)continue;
      assert.ok(Math.abs(p.getX(i)-expected)<.0001);samples++;
    }
  }
  assert.equal(samples,20);
  const channels=blade.children.filter(o=>o.name==='Conduit shoulder channel'&&o.geometry.attributes.position.getX(0)>600);
  const guides=blade.children.filter(o=>o.name==='Raised conduit guide'&&o.geometry.attributes.position.getX(0)>600);
  assert.equal(channels.length,2);assert.equal(guides.length,2);
  for(const [meshes,cut,near,far] of [[channels,3.6,.16,-.16],[guides,2.9,.19,-.05]]){
    let checked=0;
    for(const mesh of meshes){
      const support=meshes===channels?pressure:channels.find(o=>Math.sign(o.geometry.attributes.position.getZ(0))===Math.sign(mesh.geometry.attributes.position.getZ(0)));
      assert.ok(support);
      const g=mesh.geometry,a=g.attributes.position;
      for(const i of new Set(g.index.array)){
        const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
        if(x<=635||Math.abs(z)>=5.1||Math.abs(y-112.66666412353516)>.0001&&Math.abs(y-130)>.0001)continue;
        ray.set(new Vector3(740,y,z),inward);
        const hit=ray.intersectObject(support,false)[0];
        assert.ok(hit);
        assert.ok(Math.abs(x-hit.point.x-(Math.abs(z)<cut?near:far))<.0002);
        checked++;
      }
    }
    assert.equal(checked,8);
  }
});
