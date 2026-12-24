import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Ray,Raycaster,ShaderLib,Triangle,Vector3} from 'three';
import {createHash} from 'node:crypto';
import {buildCore} from '../src/core.js';
import {buildDocking} from '../src/docking.js';
import {fitOpsBroadCrown} from '../src/ops-crown.js';
import {collectFairingLids} from '../src/fairing-lid-finish.js';
import {collectDorsalTrays,dorsalTrayUV} from '../src/dorsal-tray-finish.js';
import {dorsalTray114PNG} from '../src/dorsal-tray114-map-data.js';
import {ventralTray115PNG} from '../src/ventral-tray115-map-data.js';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';
import {compactDraws,compactTriangles} from './exterior-topology.js';

const V=(...xyz)=>new Vector3(...xyz);
const near=(a,b,epsilon=.0003)=>assert.ok(Math.abs(a-b)<epsilon,`${a} != ${b}`);
const names=['Crown foot','Crown tab','Crown left rail','Crown right rail'];
const donors=new Set(['Raised crown panel channel','Crown channel returns','Crown margin rib','Crown margin returns','Crown side and lip returns']);
const vertices=mesh=>Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>V().fromBufferAttribute(mesh.geometry.attributes.position,i));
const key=p=>p.toArray().map(x=>Math.round(x*1e5)).join('/');
const triangleCount=mesh=>mesh.geometry.index.count/3;
function surfaces(mesh,offset=V(0,0,0)){
  const points=vertices(mesh),ids=mesh.geometry.index.array;
  return Array.from({length:ids.length/3},(_,i)=>{
    const q=[0,1,2].map(j=>points[ids[3*i+j]].clone().add(offset));
    return {points:q,box:new Box3().setFromPoints(q),face:new Triangle(...q)};
  });
}
const ray=new Ray(),intersection=V(),direction=V();
function crosses(a,b){
  for(let i=0;i<3;i++){
    const p=a.points[i],q=a.points[(i+1)%3],length=direction.subVectors(q,p).length();
    if(length<1e-8)continue;
    ray.set(p,direction.divideScalar(length));
    const hit=ray.intersectTriangle(...b.points,false,intersection);
    if(hit&&hit.distanceTo(p)<=length+1e-6)return true;
  }
  return false;
}
function contacts(a,b){
  let n=0;
  for(const ta of a)for(const tb of b){
    if(ta.box.intersectsBox(tb.box)&&(crosses(ta,tb)||crosses(tb,ta)))n++;
  }
  return n;
}

test('all twelve compact broad crown panels retain the stock field and return count, with measured seated trim',t=>{
  const palette=materials(),core=buildCore(palette,{preview:true});
  const crown=core.getObjectByName('Ops and communications crown');
  const panels=Array.from({length:12},(_,i)=>crown.getObjectByName('Broad crown panel '+(i+1)));
  const stock=panels.map(part=>({
    part,
    rear:part.getObjectByName('Crown side and lip returns'),
    unaffected:part.children.filter(o=>!donors.has(o.name)),
    triangles:part.children.reduce((sum,o)=>sum+triangleCount(o),0),
  }));
  const other=[];
  crown.traverse(mesh=>{
    if(mesh.isMesh&&!donors.has(mesh.name))other.push([mesh,mesh.geometry,mesh.material]);
  });
  fitOpsBroadCrown(core,palette);
  core.updateMatrixWorld(true);
  let direct=0,negative=0,visible=0,seams=0;
  const sight=new Raycaster();
  const d=y=>Math.cos(Math.PI/12)*(21.84-(y-114)*4.38/7.03);
  for(const {part,rear,unaffected,triangles} of stock){
    assert.equal(part.children.reduce((sum,o)=>sum+triangleCount(o),0),triangles);
    assert.ok(unaffected.every(o=>o.parent===part));
    const carrier=part.getObjectByName('Broad inset crown face'),bevel=part.getObjectByName('Crown panel machined edge');
    const field=surfaces(carrier),lip=surfaces(bevel);
    const corrected=part.getObjectByName(rear.name);
    assert.equal(triangleCount(corrected),8);
    const front=points=>new Set(points.filter(p=>Math.abs(p.z-d(p.y))<.0001).map(key));
    assert.deepEqual(front(vertices(corrected)),front(vertices(rear)));
    for(const p of vertices(corrected).filter(p=>Math.abs(p.z-d(p.y)+2.43)<.0001)){
      const w=(Math.abs(p.y-114)<.001?21.84:17.46)*Math.sin(Math.PI/12)-.138;
      near(Math.abs(p.x),w-2.43*Math.tan(Math.PI/12));
    }
    for(const p of vertices(corrected))near(p.z*Math.tan(Math.PI/12)-Math.abs(p.x),.138);
    const border=surfaces(part.getObjectByName('Crown trapezoid border'));
    assert.ok(contacts(surfaces(corrected),border)>0);
    assert.equal(contacts(surfaces(corrected,V(0,0,2.8)),border),0);
    seams++;
    for(const name of names){
      const cap=part.getObjectByName(name),wall=part.getObjectByName(name+' returns');
      assert.equal(triangleCount(cap),2);assert.equal(triangleCount(wall),8);
      const assembly=[...surfaces(cap),...surfaces(wall)];
      const points=vertices(wall),center=new Box3().setFromPoints(points).getCenter(V());
      for(const {face} of assembly){
        const n=face.getNormal(V()),c=face.getMidpoint(V());
        assert.ok(n.dot(c.clone().sub(center))>0,name+' inward return');
      }
      for(const host of name==='Crown foot'?[field,lip]:[field]){
        assert.ok(contacts(assembly,host)>0,part.name+' '+name+' has no seat');
        const lifted=[...surfaces(cap,V(0,0,.6)),...surfaces(wall,V(0,0,.6))];
        assert.equal(contacts(lifted,host),0);
        direct++;negative++;
      }
      for(const {face} of surfaces(cap)){
        const p=face.getMidpoint(V()),origin=part.localToWorld(p.clone().add(V(0,0,1)));
        const target=part.localToWorld(p.clone());
        sight.set(origin,target.clone().sub(origin).normalize());sight.far=1.4;
        assert.equal(sight.intersectObject(crown)[0]?.object,cap,part.name+' '+name+' obscured');
        visible++;
      }
    }
  }
  for(const [mesh,geometry,material] of other){
    assert.ok(mesh.parent);assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);
  }
  assert.equal(direct,60);assert.equal(negative,60);assert.equal(visible,96);assert.equal(seams,12);
  t.diagnostic(JSON.stringify({direct,negative,visible,seams}));
});

test('twelve fairing lids retain two decagon fans each and share the actual rim seat',t=>{
  const docking=buildDocking(materials(),{previewArches:true,previewHinge:true});
  docking.updateMatrixWorld(true);
  let count=0,seatPairs=0,negative=0,rays=0;
  const sight=new Raycaster();
  docking.traverse(port=>{
    if(port.name!=='Primary port shoulder and stops')return;
    const rims=port.children.filter(o=>o.name==='Outer fairing roundel');
    const caps=port.children.filter(o=>o.name==='Roundel plate');
    const hosts=port.children.filter(o=>o.name==='Tapered port shoulder').flatMap(o=>surfaces(o));
    assert.equal(caps.length,4);assert.equal(rims.length,4);
    const r=Math.hypot(port.position.x,port.position.z);
    for(const [i,cap] of caps.entries()){
      const rim=rims[i],a=vertices(rim),b=vertices(cap);
      assert.equal(triangleCount(rim),10);assert.equal(triangleCount(cap),10);
      assert.equal(rim.material.name,'Titanium');assert.equal(cap.material.name,'Titanium');
      const center=a[0],expectedU=center.y>0?77.25:72.27,expectedY=center.y>0?2.76:-14.82;
      near(Math.abs(center.z),expectedU);near(center.y,expectedY);
      const depth=p=>Math.hypot(p.x+r,p.z)-r-1.22*(Math.abs(p.z)-51);
      for(const p of a.slice(1)){
        near(depth(p),.77);near(Math.hypot((p.z-center.z)/.661,p.y-center.y),2.46);
      }
      near(depth(b[0]),.70);
      for(const [j,p] of b.slice(1).entries()){
        const shared=a[0].clone().lerp(a[j+1],2.23/2.46);
        assert.ok(p.distanceTo(shared)<.0001);
      }
      const seat=contacts(surfaces(rim),hosts);assert.ok(seat>0,'Rim is detached '+count);
      assert.equal(contacts(surfaces(rim,V(1.5,0,0)),hosts),0);
      seatPairs+=seat;negative++;
      for(const {face} of surfaces(cap)){
        const p=face.getMidpoint(V()),origin=port.localToWorld(p.clone().add(V(1,0,0)));
        const target=port.localToWorld(p.clone());
        sight.set(origin,target.clone().sub(origin).normalize());sight.far=1.1;
        assert.equal(sight.intersectObject(port)[0]?.object,cap,'Fairing cap covered '+count);
        rays++;
      }
      count++;
    }
  });
  assert.equal(count,12);assert.equal(negative,12);assert.equal(rays,120);
  assert.equal(collectFairingLids(docking).size,120);
  t.diagnostic(JSON.stringify({seatPairs,negative,rays}));
});

test('the short dorsal beds still occupy exactly six protected atlas cells, and only the installed lid caps receive flutes',()=>{
  const docking=buildDocking(materials(),{previewArches:true,previewHinge:true});
  const source=collectDorsalTrays(docking),short=new Set([0,3,4,7,8,11]);
  let selected=0;
  for(const [signature,section] of source){
    if(short.has(section))selected++;
    for(const point of signature.split('/')){
      const [x,y,z]=point.split(',').map(Number),[u,v]=dorsalTrayUV(x,y,z,section);
      const column=u*2,row=(1-v)*6;
      near(Math.floor(column)+2*Math.floor(row),section);
      assert.ok(Math.min(column%1,1-column%1,row%1,1-row%1)>.08);
    }
  }
  assert.equal(selected,474);
  const png=Buffer.from(dorsalTray114PNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[4096,1536]);
  assert.equal(createHash('sha256').update(png).digest('hex'),'109fd0ae0027f86276073b550b0693dc09e08a39b5a6fe23de5ba95f9b73b834');
  const underside=Buffer.from(ventralTray115PNG,'base64');
  assert.deepEqual([underside.readUInt32BE(16),underside.readUInt32BE(20)],[3072,1536]);
  assert.equal(createHash('sha256').update(underside).digest('hex'),'c5623147a72348fedfd01f8b8de7675f378a1ae9f64b19cbe12e25a9fff2f551');
  const station=assembledStation(),meshes=[];
  station.traverse(o=>{if(o.isMesh)meshes.push(o);});
  assert.equal(meshes.length,compactDraws);
  assert.equal(meshes.reduce((sum,o)=>sum+triangleCount(o),0),compactTriangles);
  const tagged=meshes.filter(o=>o.geometry.attributes.fairingLidUv);
  assert.equal(tagged.length,1);
  const [mesh]=tagged;
  assert.equal(mesh.name,'Docking ring / Titanium');
  assert.ok(mesh.material.userData.fairingLidFinish);
  const uv=mesh.geometry.attributes.fairingLidUv,ids=mesh.geometry.index.array;
  let count=0;
  for(let i=0;i<ids.length;i+=3){
    const flags=Array.from(ids.slice(i,i+3),id=>uv.getX(id)>=0);
    assert.ok(flags.every(flag=>flag===flags[0]));
    if(flags[0])count++;
  }
  assert.equal(count,120);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  mesh.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/attribute vec2 fairingLidUv/);
  assert.match(shader.fragmentShader,/lidHeight=-.046\*lidCut/);
});
