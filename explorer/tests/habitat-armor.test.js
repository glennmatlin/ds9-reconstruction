import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import * as T from 'three';
import {addHabitatArmor} from '../src/habitat-armor.js';
import armor from '../blender/src/exterior-habitat-armor.json' with {type:'json'};
import {buildHabitat} from '../src/habitat.js';
import {armorMarksPNG} from '../src/habitat-armor-map-data.js';
import {capFamily,habitatCapFace,habitatCapUV} from '../src/habitat-cap-finish.js';
import {landings} from '../src/hangar-layout.js';
import {lifeboatBanks,lifeboatOffsets} from '../src/lifeboat-wells.js';
import {panes} from '../src/housing-plan.js';
import {assembledStation} from '../src/assembled-station.js';
import {materials} from '../src/station.js';

const point=(geometry,id)=>new T.Vector3().fromBufferAttribute(geometry.attributes.position,id);
const triangles=geometry=>geometry.index.count/3;

function meshSignature(mesh){
  const digest=createHash('sha256');
  for(const a of [mesh.geometry.index,...Object.values(mesh.geometry.attributes)]){
    digest.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  }
  return [mesh.name,mesh.material.name,mesh.matrixWorld.toArray(),digest.digest('hex')].join('|');
}

function protectedSource(root){
  root.updateWorldMatrix(true,true);
  const result=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh||['Hull plate','Habitat cap armor'].includes(mesh.parent.name))return;
    if(mesh.parent.name.startsWith('Habitat section ')&&mesh.material.name==='Oxidized metal')return;
    result.push(meshSignature(mesh));
  });
  return result.sort();
}

function summary(root){
  let draws=0,triangles=0,bytes=0;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    draws++;
    triangles+=mesh.geometry.index.count/3;
    bytes+=mesh.geometry.index.array.byteLength;
    for(const a of Object.values(mesh.geometry.attributes))bytes+=a.array.byteLength;
  });
  return {draws,triangles,bytes};
}

function facePoints(geometry,i){
  return [0,1,2].map(j=>point(geometry,geometry.index.getX(i+j)));
}
function faceKey(points){
  return points.flatMap(p=>p.toArray()).map(n=>n===0?0:n).join(',');
}

// Every point where a side crosses the original local cap plane can support
// direct triangle contact, provided the point is on an actual retained cap.
function crossing(a,b,y){
  if((a.y-y)*(b.y-y)>=0)return null;
  return a.clone().lerp(b,(y-a.y)/(b.y-a.y));
}

// A positive-area overlap is forbidden inside any aperture, independently of
// the coaming or canopy over it. Transform the plate triangle to the actual
// opening's physical frame and clip its projected triangle against the box.
function overlapArea(points,pose,x0,x1,z0,z1){
  const c=Math.cos(pose.angle),s=Math.sin(pose.angle);
  let polygon=points.map(({x,z})=>[c*(x-pose.x)-s*(z-pose.z),s*(x-pose.x)+c*(z-pose.z)]);
  for(const [axis,bound,sign] of [[0,x0,1],[0,x1,-1],[1,z0,1],[1,z1,-1]]){
    const next=[];
    for(let i=0;i<polygon.length;i++){
      const a=polygon[i],b=polygon[(i+1)%polygon.length];
      const inside=p=>sign*(p[axis]-bound)>=0;
      if(inside(a))next.push(a);
      if(inside(a)!==inside(b)){
        const t=(bound-a[axis])/(b[axis]-a[axis]);
        next.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
    }
    polygon=next;
  }
  return Math.abs(polygon.reduce((sum,p,i)=>{
    const q=polygon[(i+1)%polygon.length];return sum+p[0]*q[1]-p[1]*q[0];
  },0))/2;
}

test('rebuild removes only the obsolete plates, slots, buttons and their backing',()=>{
  const control=buildHabitat(materials(),panes,{finishHabitatCladding:true});
  const candidate=buildHabitat(materials(),panes,{finishHabitatCladding:true,rebuildHabitatCaps:true});
  assert.deepEqual(protectedSource(candidate),protectedSource(control));
  assert.equal(candidate.children.filter(c=>c.name==='Habitat cap armor').length,1);
  assert.equal(candidate.getObjectByName('Hull plate'),undefined);
  assert.equal(candidate.getObjectByName('Habitat cap armor').children.length,armor.length);
});

test('all shared armor triangles are retained in the compact build and physically seated',t=>{
  const control=assembledStation({rebuildHabitatCaps:false});
  const candidate=assembledStation({relocateHabitatBands:false});
  const before=summary(control),after=summary(candidate);
  assert.equal(before.draws,after.draws);
  assert.ok(after.draws<180&&after.triangles<500000);
  // Only the backing of the old comparison changed. Each interval has
  // two exposed sides and a top, with two triangles on each surface.
  const saved=(54*(5-2)+6*(5-3))*6;
  assert.equal(before.triangles-after.triangles,252+2574-saved);
  t.diagnostic(JSON.stringify({before,after}));
  const ring=candidate.getObjectByName('Habitat ring');
  const titanium=ring.getObjectByName('Habitat ring / Titanium');
  const positions=[],actual=new Map();
  let tagged=0;
  for(let i=0;i<titanium.geometry.index.count;i+=3){
    const points=facePoints(titanium.geometry,i),key=faceKey(points);
    const selection=habitatCapFace('Titanium',points.map(p=>p.toArray()));
    const substrate=selection?.family===capFamily.cap;
    const tags=[0,1,2].map(j=>titanium.geometry.attributes.capKind.getX(titanium.geometry.index.getX(i+j)));
    assert.ok(tags.every(tag=>tag===tags[0]));
    if(substrate){
      assert.equal(tags[0],selection.tag);
      positions.push(...points.flatMap(p=>p.toArray()));
    }else{
      const tag=tags[0];
      assert.ok([0,9,13].includes(tag));
      if(tag)tagged++;
      const record=key+'|'+tag;
      actual.set(record,(actual.get(record)??0)+1);
      if(tag)for(let j=0;j<3;j++){
        const id=titanium.geometry.index.getX(i+j),uv=titanium.geometry.attributes.capUv;
        const [x,y,z]=points[j].toArray(),bearing=Math.atan2(-z,x)*180/Math.PI;
        const expected=habitatCapUV(x,y,z,bearing,true),turn=(uv.getX(id)-expected[0])/6;
        assert.ok(Math.abs(turn-Math.round(turn))<1e-6);
        assert.ok(Math.abs(uv.getY(id)-expected[1])<1e-6);
      }
    }
  }
  assert.equal(tagged,1686);
  const stock=new T.BufferGeometry();
  stock.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const support=new T.Mesh(stock,new T.MeshBasicMaterial({side:T.DoubleSide}));
  support.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  const seats=[];
  const plates=addHabitatArmor(new T.Group(),materials());
  let dorsal=0,ventral=0,added=0;
  for(const [index,part] of plates.children.entries()){
    const {geometry,name}=part;
    const {side,vertices,triangles:source}=armor[index];
    const top=side*Math.max(...vertices.map(v=>Math.abs(v[2])));
    assert.equal(triangles(geometry),source.length);
    let contact=0;
    const mount=side*20.7;
    for(let i=0;i<geometry.index.count;i+=3){
      const points=facePoints(geometry,i);
      const mark=points.every(p=>Math.abs(p.y-top)<.0002);
      const tag=mark?(side>0?9:13):0;
      const key=faceKey(points)+'|'+tag;
      const available=actual.get(key)??0;
      assert.ok(available,'Missing shared armor triangle or incorrect mark mask '+name);
      actual.set(key,available-1);
      if(mark)tagged--;
      assert.ok(new T.Triangle(...points).getArea()>1e-8,'Degenerate armor triangle '+name);
      for(const [j,a] of points.entries()){
        const hit=crossing(a,points[(j+1)%3],mount);
        if(!hit)continue;
        ray.set(hit.clone().add(new T.Vector3(0,.025*side,0)),new T.Vector3(0,-side,0));
        ray.far=.05;
        if(ray.intersectObject(support,false).some(r=>Math.abs(r.point.y-mount)<.0001))contact++;
      }
      if(side>0){
        dorsal++;
        for(const {pose} of landings)assert.ok(overlapArea(points,pose,-24.67,24.67,-22.18,22.18)<.001,'Armor over coaming or hatch '+name);
      }else{
        ventral++;
        for(const {pose} of lifeboatBanks)for(const z of lifeboatOffsets){
          assert.ok(overlapArea(points,pose,-2.18,2.18,z-2.18,z+2.18)<.001,'Armor over well '+name);
        }
      }
      added++;
    }
    seats.push(contact);
    assert.ok(contact>0,'Unseated armor plate '+name);
  }
  t.diagnostic(JSON.stringify({parts:seats.length,minDirectMountWitnesses:Math.min(...seats),dorsal,ventral,added}));
  assert.ok(dorsal>0&&ventral>0);
  assert.equal(tagged,0,'Marks entered unrelated cap or bevel faces');
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  titanium.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.habitatArmorMarksMap.value.name,'Habitat armor fine impressions');
  assert.notEqual(shader.uniforms.habitatArmorMarksMap.value,shader.uniforms.habitatCapMap.value);
  assert.match(shader.fragmentShader,/if\(habitatCapTag > 8\.5\) return textureGrad\(habitatArmorMarksMap/);
  assert.match(shader.fragmentShader,/if\(habitatCapTag > 8\.5\) capPigment = mix\(capPigment, 1\.45, capSample\.b\)/);
  assert.match(shader.fragmentShader,/diffuseColor.rgb = mix\(habitatCapTitanium,diffuseColor.rgb,capSample\.b\)/);
  assert.match(shader.fragmentShader,/habitatCapSample\(habitatCapCoord\+capDX,capDX,capDY\)\.g-capSample\.g/);
  const png=Buffer.from(armorMarksPNG,'base64');
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[4096,1024]);
  assert.equal(createHash('sha256').update(png).digest('hex'),'ecca1ee36a59786b7736fc634b7fac5909503e9ecc576148b21d568977811760');
});
