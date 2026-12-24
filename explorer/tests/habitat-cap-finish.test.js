import {compactDraws} from './exterior-topology.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {Group,Mesh,ShaderLib} from 'three';
import {buildHabitat} from '../src/habitat.js';
import {materials} from '../src/station.js';
import {assembledStation} from '../src/assembled-station.js';
import {capsPNG} from '../src/habitat-cap-map-data.js';
import {landings} from '../src/hangar-layout.js';
import {lifeboatBanks,lifeboatOffsets} from '../src/lifeboat-wells.js';
import {panes} from '../src/housing-plan.js';
import {batch} from '../src/parts.js';
import {openPassages} from '../src/passages.js';
import {habitatCapFace,capFamily} from '../src/habitat-cap-finish.js';

for(const compactLegacyCaps of [false,true])test('post-cut cap classifier matches the actual named source families, compact='+compactLegacyCaps,()=>{
const palette=materials();
const source=buildHabitat(palette,panes,{finishHabitatCladding:true,compactLegacyCaps});
source.updateWorldMatrix(true,true);
const staged=new Group();staged.name='Habitat ring';
const familyMaterials={};
function familyOf(o){
 const n=o.parent.name,mat=o.material.name;
 if(n.startsWith('Habitat section ')){
  if(mat==='Titanium')return capFamily.cap;
  if(mat==='Oxidized metal')return capFamily.backing;
 }
 if(n==='Hull plate'){
  if(mat==='Titanium'||mat==='Pale alloy')return capFamily.plate;
  if(mat==='Oxidized metal')return capFamily.slot;
  if(mat==='Bronze')return capFamily.button;
 }
 return null;
}
source.traverse(o=>{
 if(!o.isMesh)return;
 const family=familyOf(o);
 if(!family)return;
 const key=o.material.name+'/'+family;
 if(!familyMaterials[key]){
  familyMaterials[key]=o.material.clone();
  familyMaterials[key].name=key;
 }
 const copy=new Mesh(o.geometry.clone(),familyMaterials[key]);
 copy.matrixAutoUpdate=false;copy.matrix.copy(o.matrixWorld);staged.add(copy);
});
const expected=batch(staged);openPassages(expected);
const actual=batch(source);openPassages(actual);
const actualMap=new Map();
const report={};
function data(mesh,i){
 const {position,normal}=mesh.geometry.attributes,ids=mesh.geometry.index.array;
 const trip=[ids[i],ids[i+1],ids[i+2]];
 const points=trip.map(j=>[position.getX(j),position.getY(j),position.getZ(j)]);
 const key=trip.map(j=>[position.getX(j),position.getY(j),position.getZ(j),normal.getX(j),normal.getY(j),normal.getZ(j)].join(',')).join('/');
 return {points,key};
}
for(const mesh of actual.children){
 const mat=mesh.material.name;
 for(let i=0;i<mesh.geometry.index.count;i+=3){
  const {points,key}=data(mesh,i),selection=habitatCapFace(mat,points);
  if(!selection)continue;
  const full=mat+'/'+selection.family;
  const k=full+'|'+key;actualMap.set(k,(actualMap.get(k)??0)+1);
  report[full]??={selected:0,expected:0,upper:0,lower:0,top:0,side:0};
  report[full].selected++;
  report[full][points[0][1]>0?'upper':'lower']++;
  report[full][selection.tag%2?'top':'side']++;
 }
}
for(const mesh of expected.children){
 const [mat,familyString]=mesh.material.name.split('/'),family=Number(familyString);
 for(let i=0;i<mesh.geometry.index.count;i+=3){
  const {points,key}=data(mesh,i);
  // Only the outward face of substrate and shell underlies the new cap map.
  if(family===capFamily.cap&&!points.every(p=>Math.abs(Math.abs(p[1])-20.7)<.0002))continue;
  if(family===capFamily.backing&&!points.every(p=>Math.abs(Math.abs(p[1])-21)<.0002))continue;
  const full=mat+'/'+family;
  report[full]??={selected:0,expected:0,upper:0,lower:0,top:0,side:0};
  report[full].expected++;
  const k=full+'|'+key,count=actualMap.get(k)??0;
  assert.ok(count,'Missing exact source-derived face '+full);
  if(count===1)actualMap.delete(k);else actualMap.set(k,count-1);
 }
}
console.log(report);
console.log('unmatched',actualMap.size,Array.from(actualMap.entries()).slice(0,4));
assert.equal(actualMap.size,0);
});

function meshes(model){
 const result=[];
 model.traverse(obj=>{if(obj.isMesh)result.push(obj);});
 return result;
}
const faces=mesh=>mesh.geometry.index.count/3;
function point(mesh,id){
 const a=mesh.geometry.attributes.position;
 return [a.getX(id),a.getY(id),a.getZ(id)];
}

function exact(old,next,tagged=false){
 assert.equal(old.name,next.name);
 assert.equal(old.material.name,next.material.name);
 assert.deepEqual(old.matrixWorld.elements,next.matrixWorld.elements);
 assert.equal(old.castShadow,next.castShadow);
 assert.equal(old.receiveShadow,next.receiveShadow);
 const a=old.geometry,b=next.geometry;
 assert.equal(a.index.count,b.index.count);
 if(!tagged){
  assert.deepEqual(a.index.array,b.index.array);
  assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes));
  for(const [name,attr] of Object.entries(a.attributes))assert.deepEqual(attr.array,b.attributes[name].array);
 }else{
  // The face order and every indexed stock attribute remain exact, including
  // the original independent engraved strap UVs.
  for(const [name,attr] of Object.entries(a.attributes)){
   const other=b.attributes[name];assert.ok(other);
   for(let i=0;i<a.index.count;i++){
    const u=a.index.getX(i),v=b.index.getX(i);
    assert.deepEqual(attr.array.subarray(u*attr.itemSize,(u+1)*attr.itemSize),
      other.array.subarray(v*other.itemSize,(v+1)*other.itemSize));
   }
  }
 }
}

// Clip the horizontal triangle projection against the opening rectangle in its
// own physical coordinates. A positive overlap is forbidden in the retained
// cap skin. This preserves the roof and door bodies which are separate meshes.
function overlapArea(points,pose,x0,x1,z0,z1){
 const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
 let polygon=points.map(([x,,z])=>[c*(x-pose.x)-s*(z-pose.z),s*(x-pose.x)+c*(z-pose.z)]);
 for(const [axis,bound,sign] of [[0,x0,1],[0,x1,-1],[1,z0,1],[1,z1,-1]]){
  const next=[];
  for(let i=0;i<polygon.length;i++){
   const a=polygon[i],b=polygon[(i+1)%polygon.length],inside=p=>sign*(p[axis]-bound)>=0;
   if(inside(a))next.push(a);
   if(inside(a)!==inside(b)){
    const t=(bound-a[axis])/(b[axis]-a[axis]);
    next.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
   }
  }
  polygon=next;
 }
 return Math.abs(polygon.reduce((sum,p,i)=>{
  const q=polygon[(i+1)%polygon.length];return sum+p[0]*q[1]-p[1]*q[0];
 },0))/2;
}

test('legacy backing stays beneath the plate margin and retains the cuts on both sides',()=>{
  for(const compactLegacyCaps of [true,false]){
    const root=buildHabitat(materials(),panes,{finishHabitatCladding:true,compactLegacyCaps});
    const swept=new Map();
    for(const group of root.children.filter(o=>o.name.startsWith('Habitat section '))){
      const rows=group.children.filter(o=>o.isMesh&&o.material.name==='Oxidized metal');
      assert.equal(rows.length,2);
      for(const row of rows){
        const {position}=row.geometry.attributes;
        const dorsal=position.getY(0)>0;
        const hatches=(dorsal?landings:lifeboatBanks).map(({pose})=>
          Math.acos(Math.cos(group.rotation.y-Math.atan2(-pose.z,pose.x)))*180/Math.PI);
        const gap=Math.min(...hatches),steps=row.geometry.parameters.segments;
        assert.equal(steps,compactLegacyCaps?(gap<5?5:dorsal&&gap<10?3:2):6);
        swept.set(steps,(swept.get(steps)??0)+1);
        const halfStep=9.48*Math.PI/(360*steps);
        assert.ok(275.36*Math.cos(halfStep)>274.86+.26);
        if(dorsal&&gap<10)assert.ok(245.76*(1-Math.cos(halfStep))<.10);
      }
    }
    assert.deepEqual(Object.fromEntries(swept),compactLegacyCaps?{2:54,3:6,5:12}:{6:72});
  }
});

test('compact cap atlas preserves spectral materials, openings, and the strict draw budget',()=>{
 const original=assembledStation({finishHabitatCaps:false,rebuildHabitatCaps:false}),candidate=assembledStation({rebuildHabitatCaps:false});
 original.updateWorldMatrix(true,true);candidate.updateWorldMatrix(true,true);
 const old=meshes(original),next=meshes(candidate);
 assert.equal(old.length,compactDraws-1);
 assert.equal(next.length,compactDraws-1);
 const tris=next.reduce((n,o)=>n+faces(o),0);
 assert.equal(old.reduce((n,o)=>n+faces(o),0),tris);
 assert.ok(tris<500000);
 const changed=next.filter(o=>o.geometry.attributes.capKind);
 assert.equal(changed.length,4);
 const families={};
 const wells=Array.from({length:12},()=>({area:0,near:0}));
 const hatches=Array.from({length:6},()=>({area:0,near:0}));
 let atlas=null, extraVertices=0,total=0;
 for(const [i,obj] of next.entries()){
  const before=old[i],g=obj.geometry,a=g.attributes,affected=Boolean(a.capKind);
  exact(before,obj,affected);
  if(!affected)continue;
  assert.equal(next.filter(o=>o.material===obj.material).length,1);
  assert.equal(obj.material.roughness,before.material.roughness);
  assert.equal(obj.material.metalness,before.material.metalness);
  assert.ok(obj.material.color.equals(before.material.color));
  // The Bronze's prior strap textures retain the same channel and data bytes.
  for(const prop of ['map','bumpMap']){
   assert.equal(Boolean(obj.material[prop]),Boolean(before.material[prop]));
   if(obj.material[prop]){
    assert.equal(obj.material[prop].channel,before.material[prop].channel);
    assert.deepEqual(obj.material[prop].image.data,before.material[prop].image.data);
   }
  }
  extraVertices+=a.position.count-before.geometry.attributes.position.count;
  for(let j=0;j<g.index.count;j+=3){
   const ids=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
   const points=ids.map(id=>point(obj,id));
   const selected=habitatCapFace(obj.material.name,points);
   const tags=ids.map(id=>a.capKind.getX(id));
   assert.ok(tags.every(tag=>tag===(selected?.tag??0)));
   if(!selected)continue;
   total++;
   families[selected.family]=(families[selected.family]??0)+1;
   const uv=ids.map(id=>[a.capUv.getX(id),a.capUv.getY(id)]);
   assert.ok(Math.max(...uv.map(p=>p[0]))-Math.min(...uv.map(p=>p[0]))<.2);
   for(const [k,[x,y,z]] of points.entries()){
    const u=(Math.atan2(-z,x)*180/Math.PI+5)/60;
    const v=(Math.min(1,Math.max(0,(Math.hypot(x,z)-244.56)/32))+Number(y>0))/2;
    assert.ok(Math.abs((uv[k][0]-u)/6-Math.round((uv[k][0]-u)/6))<1e-6);
    assert.ok(Math.abs(uv[k][1]-v)<1e-6);
   }
   if(points[0][1]<0){
    for(const [index,{pose}] of lifeboatBanks.entries())for(const [k,offset] of lifeboatOffsets.entries()){
     const entry=wells[2*index+k];
     entry.area+=overlapArea(points,pose,-2.18,2.18,offset-2.18,offset+2.18);
     if(overlapArea(points,pose,-2.5,2.5,offset-2.5,offset+2.5)>1e-5)entry.near++;
    }
   }else{
    for(const [index,{pose}] of landings.entries()){
     const entry=hatches[index];
     entry.area+=overlapArea(points,pose,-15.04,15.04,-10.94,10.94);
     if(overlapArea(points,pose,-15.5,15.5,-11.4,11.4)>1e-5)entry.near++;
    }
   }
  }
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  obj.material.onBeforeCompile(shader);
  const map=shader.uniforms.habitatCapMap.value;
  if(!atlas)atlas=map;else assert.equal(map,atlas);
  assert.equal(map.colorSpace,'');
  assert.equal(map.flipY,true);
  assert.match(shader.vertexShader,/flat varying float habitatCapTag/);
  assert.match(shader.fragmentShader,/if\(capType > 2.5\) diffuseColor.rgb = mix/);
  assert.match(shader.fragmentShader,/capSample.r \* \(255.0\/224.0\)/);
  assert.match(shader.fragmentShader,/capType < 1.5 \|\| \(capType > 2.5 && capType < 3.5\)/);
 }
 assert.deepEqual(families,{1:804,2:2838,3:624,4:1272,5:8100});
 // The measured guard band is 12 mm inside the actual well cut, and 21 mm
 // inside the hatch cut. Every cap patch near a hole retains its stock cut.
 assert.ok(wells.every(w=>w.area<.001&&w.near>0),JSON.stringify(wells));
 assert.ok(hatches.every(h=>h.area<.001&&h.near>0),JSON.stringify(hatches));
 const png=Buffer.from(capsPNG,'base64');
 assert.equal(png.readUInt32BE(16),4096);
 assert.equal(png.readUInt32BE(20),1024);
 assert.equal(createHash('sha256').update(png).digest('hex'),'94882100817812c4a736037e4bea2e7c021d15900689ede3f17319c0e7e84193');
 assert.equal(total,13638);
 assert.equal(extraVertices,2546);
});

test('the full film intake never adds the cap shader or attributes',()=>{
 const stock=assembledStation({fullDetail:true,fitCoreCastings:false,finishReceivers:false,finishHabitatCaps:false});
 const candidate=assembledStation({fullDetail:true,fitCoreCastings:false,finishReceivers:false,finishHabitatCaps:true});
 stock.updateWorldMatrix(true,true);candidate.updateWorldMatrix(true,true);
 const old=meshes(stock),next=meshes(candidate);
 assert.equal(old.length,next.length);
 for(const [i,obj] of next.entries()){
  exact(old[i],obj);
  assert.equal(obj.geometry.attributes.capKind,undefined);
  assert.equal(obj.material.userData.habitatCapFinish,undefined);
 }
});
