import assert from 'node:assert/strict';
import test from 'node:test';
import {Ray,Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {materials} from '../src/station.js';
import {addOpsMounts} from '../src/ops-mounts.js';
import {frame} from '../src/transport.js';
import {omitCrownSeatedFaces} from '../src/crown-seated-faces.js';
import plan from '../blender/src/exterior-ops-mounts.json' with {type:'json'};
import {ops} from '../src/ops-layout.js';

test('Ops seam seats preserve their source crown and all functional apertures',()=>{
  const m=materials(),core=buildCore(m,{preview:true,includeShoulder:false});
  const crown=core.getObjectByName('Ops and communications crown');
  const ray=new Raycaster(),points=[],turn=2*Math.PI;
  const local=(angle,u,r,y)=>new Vector3(Math.cos(angle)*r+Math.sin(angle)*u,y,Math.sin(angle)*r-Math.cos(angle)*u);
  const trace=(a,b)=>{
    ray.set(a,b.clone().sub(a).normalize());
    ray.near=.0001;ray.far=a.distanceTo(b)+.1;
    return ray.intersectObject(crown).map(h=>[h.object.name,h.distance]);
  };
  for(let i=0;i<18;i++){
    const a=Math.PI/2-frame.angle+i*turn/18;
    for(const u of [-2.4,0,2.4]){
      points.push([local(a,u,36,106.02),local(a,u,27.2,106.02)]);
      points.push([local(a,u,36,107.7),local(a,u,27.2,105.85)]);
    }
  }
  const floor=ops.base+ops.office,c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  const office=(x,y,z)=>new Vector3(c*x+s*z,floor+y,c*z-s*x);
  for(const x of [-1.44,-.78,0,.78,1.44])for(const y of [1.86,2.22,2.84,3.42,3.88]){
    points.push([office(x,y,34),office(x,y,18)]);
    for(const [u,z] of [[0,9.75],[-.90,9.56],[.90,9.56],[0,6.72]])
      points.push([office(u,1.64,z),office(x,y,32)]);
  }
  crown.updateMatrixWorld(true);
  const before=points.map(([a,b])=>trace(a,b)[0]);
  const seat=addOpsMounts(core,m);
  crown.updateMatrixWorld(true);
  assert.equal(seat.geometry.attributes.position.count,60*4);
  assert.equal(seat.geometry.index.count/3,60*4);
  const after=points.map(([a,b])=>trace(a,b)[0]);
  assert.deepEqual(after,before);
});

const carriers={
  'Saucer shoulder backing':['Ops lower saucer','Ops roof and seat','Platform crownward shoulder'],
  'Platform recess seat':['Ops roof and seat','Curved platform recess'],
  'Crown skirt seat':['Ops roof and seat','Crown skirt recessed foundation'],
  'Equipment left seat':['Ops roof and seat','Crown equipment base'],
  'Equipment right seat':['Ops roof and seat','Crown equipment base'],
  'Drum hub seat':['Crown equipment drum','Crown equipment drum hub'],
  'Lower saucer neck seat':['Ops lower saucer','Ops pedestal and neck'],
};

function meshFaces(mesh){
  const g=mesh.geometry,p=g.attributes.position;
  const vertices=Array.from({length:p.count},(_,i)=>
    new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld));
  const ids=g.index?.array??vertices.map((_,i)=>i),faces=[];
  for(let i=0;i<ids.length;i+=3)faces.push([vertices[ids[i]],vertices[ids[i+1]],vertices[ids[i+2]]]);
  return faces;
}

function intersects(seat,faces){
  const ray=new Ray(),hit=new Vector3();
  for(const [i,j] of [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]){
    const length=seat[i].distanceTo(seat[j]);
    ray.set(seat[i],seat[j].clone().sub(seat[i]).normalize());
    for(const triangle of faces)if(ray.intersectTriangle(...triangle,false,hit)&&hit.distanceTo(ray.origin)<=length)return true;
  }
  return false;
}

test('each closed crown support reaches its own joined parts after seated faces are omitted',()=>{
  const m=materials(),core=buildCore(m,{preview:true,includeShoulder:false});
  const crown=core.getObjectByName('Ops and communications crown');
  const seats=addOpsMounts(core,m);
  omitCrownSeatedFaces(core);
  crown.updateMatrixWorld(true);
  const names=new Set(Object.values(carriers).flat());
  const surfaces=new Map(Array.from(names,name=>[name,[]]));
  crown.traverse(mesh=>{
    if(mesh.isMesh&&names.has(mesh.name))surfaces.get(mesh.name).push(...meshFaces(mesh));
  });
  const faces=meshFaces(seats),p=seats.geometry.attributes.position;
  let mount=0,total=0;
  const errors=[];
  for(const spec of plan.mounts)for(let i=0;i<spec.count;i++){
    if(spec.exclude?.includes(i))continue;
    const points=Array.from({length:4},(_,j)=>
      new Vector3().fromBufferAttribute(p,4*mount+j).applyMatrix4(seats.matrixWorld));
    const center=points.reduce((v,t)=>v.add(t),new Vector3()).multiplyScalar(.25);
    for(const [a,b,c] of faces.slice(4*mount,4*mount+4)){
      assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().sub(center))>0,spec.name);
    }
    for(const name of carriers[spec.name]){
      const target=surfaces.get(name);
      if(!intersects(points,target))errors.push([spec.name,i,name]);
      assert.ok(!intersects(points.map(v=>v.clone().addScalar(500)),target));
      total++;
    }
    mount++;
  }
  assert.deepEqual(errors,[]);
  assert.equal(total,138);
  assert.equal(mount,60);
});
