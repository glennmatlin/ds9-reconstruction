import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import {createHash} from 'node:crypto';
import test from 'node:test';
import * as T from 'three';
import {buildCore} from '../src/core.js';
import {addOpsTerrace,opsTerraceGeometry,terraceRecess,terraceRows} from '../src/ops-terrace.js';
import {materials,buildStages} from '../src/station.js';
import {assembledStation} from '../src/assembled-station.js';
import {lookout,sightAngles} from '../src/lookout-band.js';
import {bridgeRadius} from '../src/lookout-plan.js';
import layout from '../blender/src/exterior-ops-terrace.json' with {type:'json'};

const V=(...args)=>new T.Vector3(...args);
const point=(g,id)=>V().fromBufferAttribute(g.attributes.position,id);
const ring=(r,bearing,height)=>V(r*Math.cos(bearing),height,r*Math.sin(bearing));
const radians=T.MathUtils.degToRad;
const near=(a,b,tolerance=.003)=>assert.ok(Math.abs(a-b)<tolerance,a+' != '+b);

test('the authored exposed courses are continuous and retain each groove size and material',()=>{
  const g=opsTerraceGeometry(),edges=new Map(),counts=[0,0,0];
  assert.equal(g.index.count/3,1020);
  const key=p=>p.toArray().map(n=>Math.round(n*10000)).join(',');
  for(const group of g.groups){
    counts[group.materialIndex]+=group.count/3;
    for(let j=group.start;j<group.start+group.count;j+=3){
      const vertices=[0,1,2].map(k=>point(g,g.index.getX(j+k)));
      assert.ok(new T.Triangle(...vertices).getArea()>1e-7);
      const ids=vertices.map(key);
      for(let i=0;i<3;i++){
        const a=ids[i],b=ids[(i+1)%3],k=[a,b].sort().join('/');
        const found=edges.get(k)??{count:0,sign:0,vertices:[vertices[i],vertices[(i+1)%3]]};
        found.count++;
        found.sign+=a<b?1:-1;
        edges.set(k,found);
      }
    }
  }
  assert.deepEqual(counts,[740,200,80]);
  const boundary=[...edges.values()].filter(edge=>edge.count===1);
  assert.equal(boundary.length,100);
  for(const edge of edges.values()){
    assert.ok(edge.count===1||edge.count===2&&edge.sign===0);
    if(edge.count===1)assert.ok([59.15,70.19].some(y=>edge.vertices.every(v=>Math.abs(v.y-y)<.0001)));
  }
  const levels=new Set();
  for(let i=0;i<g.attributes.position.count;i++){
    const p=point(g,i),r=Math.hypot(p.x,p.z);
    const angle=T.MathUtils.radToDeg(Math.atan2(p.z,p.x));
    const expected=terraceRows.filter(index=>Math.abs(r-layout.profile[index][0])<.0001)
      .map(index=>({index,height:layout.profile[index][1]-layout.depth*layout.profile[index][2]*terraceRecess(angle)}))
      .find(({height})=>Math.abs(p.y-height)<.0001);
    assert.ok(expected,'Unknown compact section vertex '+p.toArray());
    levels.add(expected.index);
  }
  assert.deepEqual([...levels].sort((a,b)=>a-b),terraceRows);
});

test('every sector reaches the old pressure wall and displays both shallow groove and adjoining opaque metal',t=>{
  const palette=materials(),core=buildCore(palette,{preview:true,includeShoulder:false});
  const deck=core.getObjectByName('Promenade and upper core');
  const mesh=addOpsTerrace(deck,palette),stock=core.getObjectByName('Upper core pressure shell');
  core.updateMatrixWorld(true);
  const ray=new T.Raycaster(),down=V(0,-1,0),g=mesh.geometry;
  const cast=(object,r,bearing,height=74)=>{
    ray.set(ring(r,bearing,height),down);ray.far=35;
    return ray.intersectObject(object,false)[0];
  };
  const material=hit=>mesh.material[hit.face.materialIndex].name;
  const floor=[],outer=[],grooves=[];
  for(let i=0;i<layout.count;i++){
    const a=i*layout.step,groove=radians(a),panel=radians(a+layout.step/2);
    const low=cast(mesh,40,groove),high=cast(mesh,40,panel);
    const exact=layout.profile[6][1]+(40-layout.profile[6][0])/(layout.profile[7][0]-layout.profile[6][0])*(layout.profile[7][1]-layout.profile[6][1]);
    near(low.point.y,exact-layout.depth,.005);
    assert.ok(high.point.y>low.point.y+.17&&high.point.y<low.point.y+.26);
    assert.equal(material(low),'Oxidized metal');
    assert.equal(material(high),'Titanium');
    grooves.push(high.point.y-low.point.y);
    for(const bearing of [groove,panel]){
      for(const radius of [35.8,38.2,42.3,44.2,47.0,48.5]){
        ray.set(ring(radius,bearing,75),down);ray.far=20;
        const hit=ray.intersectObject(deck,true)[0];
        assert.equal(hit?.object.name,mesh.name,'Legacy liner still occludes shelf at '+[radius,bearing]);
      }
    }
  }
  const visited=new Set(),edges=Array.from(g.index.array);
  for(let j=0;j<edges.length;j+=3){
    for(let k=0;k<3;k++){
      const ia=edges[j+k],ib=edges[j+(k+1)%3],id=[ia,ib].sort((a,b)=>a-b).join('/');
      if(visited.has(id))continue;
      visited.add(id);
      const a=point(g,ia),b=point(g,ib),r=[Math.hypot(a.x,a.z),Math.hypot(b.x,b.z)];
      const inner=Math.min(a.y,b.y)<59.151&&Math.max(a.y,b.y)>64.25;
      const slope=r.some(v=>Math.abs(v-45.84)<.001)&&r.some(v=>Math.abs(v-50.52)<.001)
        &&Math.max(a.y,b.y)>70.84;
      if(!inner&&!slope)continue;
      ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b);
      const hit=ray.intersectObject(stock,false)[0];
      if(inner){assert.ok(hit,'Missing floor contact');floor.push(hit.point.y);}
      if(slope){assert.ok(hit,'Missing actual upper pressure return contact');outer.push(hit.point.y);}
    }
  }
  assert.ok(floor.length>=40&&outer.length>=60);
  assert.ok(floor.every(y=>Math.abs(y-59.18)<.001));
  assert.ok(outer.every(y=>y>69&&y<70.85));
  t.diagnostic(JSON.stringify({floorContacts:floor.length,outerContacts:outer.length,grooveDepth:[Math.min(...grooves),Math.max(...grooves)]}));
});

function meshes(root){
  const items=[];root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh)items.push(o);});
  return items;
}

function digest(o){
  const hash=createHash('sha256');
  for(const a of [o.geometry.index,...Object.values(o.geometry.attributes)])
    hash.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
  return hash.digest('hex');
}

function triangles(mesh){
  const g=mesh.geometry,positions=g.attributes.position,normals=g.attributes.normal,faces=new Map();
  for(let i=0;i<g.index.count;i+=3){
    const ids=[0,1,2].map(k=>g.index.getX(i+k));
    const key=ids.flatMap(id=>[positions.getX(id),positions.getY(id),positions.getZ(id),normals.getX(id),normals.getY(id),normals.getZ(id)]).join(',');
    faces.set(key,(faces.get(key)??0)+1);
  }
  return faces;
}

test('compact assembly preserves every unrelated batch, all former pressure triangles and draw order',t=>{
  const control=assembledStation({finishOpsTerrace:false}),candidate=assembledStation();
  const before=meshes(control),after=meshes(candidate);
  assert.equal(before.length,compactDraws);
  assert.equal(after.length,before.length);
  let oldCount=0,newCount=0,changed=0;
  for(const [i,obj] of after.entries()){
    const old=before[i];
    assert.equal(obj.name,old.name);
    assert.deepEqual(obj.matrixWorld.toArray(),old.matrixWorld.toArray());
    oldCount+=old.geometry.index.count/3;
    newCount+=obj.geometry.index.count/3;
    if(digest(obj)===digest(old))continue;
    assert.match(obj.name,/^Promenade and upper core \/ (Titanium|Oxidized metal|Pale alloy)$/);
    const source=triangles(old),actual=triangles(obj);
    for(const [key,count] of source)assert.ok((actual.get(key)??0)>=count,'Existing surface changed in '+obj.name);
    changed++;
  }
  assert.equal(changed,3);
  assert.equal(oldCount,compactTriangles-1020);
  assert.equal(newCount-oldCount,1020);
  assert.equal(newCount,compactTriangles);
  assert.ok(newCount<500000);
  // These are the existing 150 exterior sightlines through the upper
  // observation gallery. The new shelf must leave that glazing first hit.
  const core=buildStages().next().value.root.getObjectByName('Core');
  core.updateMatrixWorld(true);
  const glass=core.getObjectByName('Gallery windows'),ray=new T.Raycaster();
  const step=(a,r,y,u)=>V(r*Math.cos(a)-u*Math.sin(a),y,r*Math.sin(a)+u*Math.cos(a));
  for(const a of sightAngles.flat())for(const side of [-1,0,1]){
    const eye=step(a,bridgeRadius,67.62,side*.93),pane=step(a,lookout.radius-.52,67.62,side*.52);
    const outward=pane.clone().sub(eye).normalize();
    ray.set(eye,outward);ray.far=12;
    const hit=ray.intersectObject(core)[0];
    assert.equal(hit?.object.id,glass.id);
    assert.ok(hit.point.distanceTo(pane)<.028);
  }
  t.diagnostic(JSON.stringify({draws:after.length,oldCount,newCount,glassRays:150}));
});

test('full-detail build never includes the compact shelf',()=>{
  const source=meshes(buildStages({fullDetail:true,finishOpsTerrace:false}).next().value.root);
  const control=meshes(buildStages({fullDetail:true,finishOpsTerrace:true}).next().value.root);
  assert.deepEqual(control.map(o=>[o.name,digest(o)]),source.map(o=>[o.name,digest(o)]));
});
