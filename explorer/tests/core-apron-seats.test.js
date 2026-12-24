import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Ray,Triangle,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {buildStages,materials} from '../src/station.js';
import {seatVentralCoreApron} from '../src/core-apron-seats.js';

function surface(mesh){
  const {index,attributes:{position}}=mesh.geometry;
  return Array.from({length:index.count/3},(_,i)=>{
    const points=[0,1,2].map(j=>new Vector3().fromBufferAttribute(position,index.getX(i*3+j)));
    return {points,box:new Box3().setFromPoints(points),triangle:new Triangle(...points)};
  });
}

const point=new Vector3(),direction=new Vector3(),ray=new Ray();
function crosses(a,b){
  for(let i=0;i<3;i++){
    const p=a.points[i],q=a.points[(i+1)%3],length=direction.subVectors(q,p).length();
    if(length<1e-8)continue;
    ray.set(p,direction.divideScalar(length));
    const hit=ray.intersectTriangle(...b.points,false,point);
    if(hit&&hit.distanceTo(p)<=length+1e-6)return true;
  }
  return a.points.some(p=>b.triangle.closestPointToPoint(p,point).distanceTo(p)<1e-6);
}

const touches=(a,b)=>a.box.intersectsBox(b.box)&&(crosses(a,b)||crosses(b,a));
const signature=points=>points.map(p=>p.toArray().map(x=>Math.round(x*1e5)).join(',')).sort().join('/');
function containsPoint(triangles,p){
  return triangles.some(face=>face.triangle.closestPointToPoint(p,point).distanceTo(p)<.0002);
}

function identify(mesh){
  const p=mesh.geometry.attributes.position;
  const x=p.getX(0)+p.getX(8),z=p.getZ(0)+p.getZ(8);
  return {sector:(Math.round(Math.atan2(z,x)/(2*Math.PI/18))+18)%18,
          radius:Math.hypot(p.getX(0),p.getZ(0))};
}

function rawPanels(core){
  return core.getObjectByName('Promenade and upper core').children.filter(o=>{
    if(!o.isMesh)return false;
    if(['Ventral outer apron','Soffit panel joint'].includes(o.name))return true;
    return o.name==='Ventral shoulder facing'&&[2,4,10,14].includes(identify(o).sector);
  });
}

function pressureCourse(faces,inner){
  const [low,high,bottom,top]=inner?[95.9,115.15,-13,-.62]:[115.15,138.6,-.62,8.71];
  return faces.filter(face=>face.points.every(p=>{
    const r=Math.hypot(p.x,p.z),ideal=bottom+(r-low)*(top-bottom)/(high-low);
    return r>low-.55&&r<high+.15&&Math.abs(p.y-ideal)<.10;
  }));
}

function translate(face,dy){
  const points=face.points.map(p=>p.clone().add(new Vector3(0,dy,0)));
  return {points,box:new Box3().setFromPoints(points),triangle:new Triangle(...points)};
}

test('all 58 compact apron and inner shoulder returns survive the actual cuts and attach to their named carriers',t=>{
  const raw=buildCore(materials(),{includeShoulder:false,preview:true,fitCoreCastings:true});
  const panels=rawPanels(raw);
  assert.equal(panels.length,58);
  const snapshots=panels.map(mesh=>({
    mesh,top:surface(mesh),positions:mesh.geometry.attributes.position.array.slice(),
    normals:mesh.geometry.attributes.normal.array.slice(),indices:mesh.geometry.index.array.slice()
  }));
  seatVentralCoreApron(raw);
  const stage=buildStages().next().value.root;
  const prefix='Promenade and upper core / ';
  const materialsFaces=Object.fromEntries(['Titanium','Oxidized metal'].map(role=>[
    role,surface(stage.getObjectByName(prefix+role))
  ]));
  const maps=Object.fromEntries(Object.entries(materialsFaces).map(([role,faces])=>[
    role,new Map(faces.map(face=>[signature(face.points),face]))
  ]));
  const shell=pressureCourse(materialsFaces.Titanium,false);
  const inner=pressureCourse(materialsFaces.Titanium,true);
  const aprons=new Map(),results={outer:0,inner:0,joints:0,triangles:0,negative:0};
  // Build pressure-backed apron seats before testing the overlay joints.
  for(const spec of snapshots){
    const {mesh,top,positions,normals,indices}=spec;
    const g=mesh.geometry,p=g.attributes.position;
    assert.deepEqual(p.array.slice(0,positions.length),positions);
    assert.deepEqual(g.attributes.normal.array.slice(0,normals.length),normals);
    assert.deepEqual(g.index.array.slice(0,indices.length),indices);
    assert.equal(g.index.count-indices.length,6);
    const role=mesh.material.name;
    const returned=surface(mesh).slice(-2).map(face=>{
      const actual=maps[role].get(signature(face.points));
      assert.ok(actual,'Missing actual seat '+mesh.name);
      return actual;
    });
    assert.equal(returned.length,2);
    const {sector}=identify(mesh);
    if(mesh.name==='Ventral outer apron'){
      const bounds=new Box3().setFromPoints(top.flatMap(face=>face.points)).expandByScalar(.0002);
      const actualTop=materialsFaces.Titanium.filter(face=>face.box.intersectsBox(bounds)&&
        face.points.every(p=>containsPoint(top,p)));
      assert.ok(actualTop.length>=4);
      aprons.set(sector,[...actualTop,...returned]);
      spec.carrier=shell;
      results.outer++;
    }else if(mesh.name==='Ventral shoulder facing'){
      spec.carrier=inner;
      results.inner++;
    }
    spec.returned=returned;
  }
  for(const spec of snapshots){
    const {mesh,returned}=spec;
    const carrier=mesh.name==='Soffit panel joint'?aprons.get(identify(mesh).sector):spec.carrier;
    assert.ok(carrier?.length);
    assert.ok(returned.some(a=>carrier.some(b=>touches(a,b))),mesh.name+' '+JSON.stringify(identify(mesh))+' missing carrier');
    assert.ok(!returned.map(face=>translate(face,-1)).some(a=>carrier.some(b=>touches(a,b))));
    if(mesh.name==='Soffit panel joint')results.joints++;
    results.triangles+=returned.length;results.negative++;
  }
  assert.deepEqual(results,{outer:18,inner:4,joints:36,triangles:2*(18+4+36),negative:58});
  t.diagnostic(JSON.stringify(results));
});
