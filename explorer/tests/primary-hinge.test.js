import assert from 'node:assert/strict';
import test from 'node:test';
import {primary} from '../src/primary-plan.js';
import {Box3,Raycaster,Vector3} from 'three';
import {buildDocking} from '../src/docking.js';
import {materials} from '../src/station.js';
import {hingeStudy} from '../src/primary-hinge.js';

const NAME='Measured lower-left shoulder hinge';
const port=(model,bearing)=>model.getObjectByName('Primary docking port '+bearing+'°');
const shoulder=(model,bearing)=>port(model,bearing).getObjectByName('Primary port shoulder and stops');
const world=(object,index)=>new Vector3().fromBufferAttribute(object.geometry.attributes.position,index).applyMatrix4(object.matrixWorld);
const near=(a,b,t=1e-4)=>assert.ok(Math.abs(a-b)<t,`${a} differs from ${b}`);
function member(root,name){
  const rows=root.children.filter(o=>o.name===name&&new Box3().setFromBufferAttribute(o.geometry.attributes.position).getCenter(new Vector3()).y<0&&new Box3().setFromBufferAttribute(o.geometry.attributes.position).getCenter(new Vector3()).z>0);
  assert.equal(rows.length,1);return rows[0];
}
function signatures(model){
  const stock=[];
  model.traverse(o=>{
    if(!o.isMesh||o.name===NAME)return;
    stock.push({name:o.name,material:Array.isArray(o.material)?o.material.map(m=>m.name):o.material.name,
      pos:o.geometry.attributes.position.array,normal:o.geometry.attributes.normal?.array,indices:o.geometry.index?.array,
      matrix:o.matrixWorld.toArray()});
  });
  return stock;
}
function edges(object){
  const ids=object.geometry.index?.array??Array.from({length:object.geometry.attributes.position.count},(_,i)=>i),unique=new Map();
  for(let i=0;i<ids.length;i+=3)for(let j=0;j<3;j++){
    const a=ids[i+j],b=ids[i+(j+1)%3];const key=a<b?`${a}/${b}`:`${b}/${a}`;if(!unique.has(key))unique.set(key,[a,b]);
  }
  return [...unique.values()];
}
function crossed(source,target){
  const ray=new Raycaster(),hits=[];
  for(const [a,b] of edges(source)){
    const start=world(source,a),end=world(source,b),delta=end.clone().sub(start),length=delta.length();
    if(length<1e-9)continue;
    ray.set(start,delta.normalize());ray.far=length;
    for(const hit of ray.intersectObject(target))if(hit.distance<=length)hits.push(hit.point);
  }
  return hits;
}
function touches(a,b){
  const ba=new Box3().setFromObject(a,true),bb=new Box3().setFromObject(b,true);
  if(!ba.intersectsBox(bb))return [];
  return [...crossed(a,b),...crossed(b,a)];
}
function worldVector(v,bearing){
  return new Vector3(...v).applyAxisAngle(new Vector3(0,1,0),-bearing*Math.PI/180);
}
function validateBody(root,bearing,preview){
  const body=root.getObjectByName(NAME),data=body.userData.hinge,positions=body.geometry.attributes.position;
  assert.equal(root.children.filter(o=>o.name===NAME).length,1);
  assert.equal(data.preview,preview);assert.equal(body.geometry.index.count/3,preview?160:480);
  const foot=new Vector3(...data.foot).applyMatrix4(root.matrixWorld),normal=new Vector3(...data.normal).transformDirection(root.matrixWorld);
  const u=new Vector3(...data.u).transformDirection(root.matrixWorld),v=new Vector3(...data.v).transformDirection(root.matrixWorld);
  assert(foot.distanceTo(worldVector(hingeStudy.worldFoot,bearing))<.0002);
  assert(normal.distanceTo(worldVector(hingeStudy.normal,bearing))<.0002);
  near(data.originalSocketLineDistance,1.55234765);
  const heights=[];let radial=0;
  for(let i=0;i<positions.count;i++){
    const p=world(body,i),q=p.clone().sub(foot),h=q.dot(normal);heights.push(h);
    const tangent=[q.dot(u),q.dot(v)];radial=Math.max(radial,Math.hypot(...tangent));
    if(h<=.65){
      const allowed=data.wallReferenceDistance+data.wallSlope*(h-data.wallReferenceHeight)+data.lap;
      assert(tangent[0]*data.keyDirection[0]+tangent[1]*data.keyDirection[1]<=allowed+.0002,'Mating lap exceeds the fitted key');
    }
    // The studied shield is far from the cargo bore and closed jaws.
    const local=p.clone().applyAxisAngle(new Vector3(0,1,0),bearing*Math.PI/180);
    assert(local.z>58&&local.z<69&&local.y<-2&&local.y>-10&&Math.hypot(p.x,p.z)<primary.jawRadius);
  }
  near(Math.min(...heights),-.16);near(Math.max(...heights),1.08);near(radial,2.14);
  const contacts={};
  for(const o of [member(root,'Raised shoulder escutcheon'),member(root,'Shield tie socket')]){
    const hits=touches(body,o);assert(hits.length>0,`${bearing} ${preview} has no real contact with ${o.name}`);
    assert(hits.every(p=>p.distanceTo(foot)<2.6),'Contact escapes the small flange');
    contacts[o.name]=hits.length;
  }
  for(const other of root.children){
    if(!other.isMesh||other===body||other===member(root,'Raised shoulder escutcheon')||other===member(root,'Shield tie socket'))continue;
    assert.equal(touches(body,other).length,0,`Unexpected contact at ${bearing}: ${other.name}`);
  }
  const map=new Map();
  const index=body.geometry.index.array;
  for(let i=0;i<index.length;i+=3){
    const p=world(body,index[i]),q=world(body,index[i+1]),r=world(body,index[i+2]);
    assert(q.sub(p).cross(r.sub(p)).lengthSq()>1e-10,'Degenerate hinge triangle');
    for(let j=0;j<3;j++){
      const a=index[i+j],b=index[i+(j+1)%3],key=a<b?`${a}/${b}`:`${b}/${a}`;
      map.set(key,(map.get(key)??0)+1);
    }
  }
  assert([...map.values()].every(count=>count===2),'Hinge shell must be closed and manifold');
  return {body,contacts};
}

test('the scoped lower-left addition keeps all other docking geometry and through-bolts unchanged',t=>{
  const m=materials(),before=buildDocking(m,{fitHinge:false}),after=buildDocking(m,{fitHinge:true});
  before.updateWorldMatrix(true,true);after.updateWorldMatrix(true,true);
  assert.deepEqual(signatures(after),signatures(before));
  let actual=0;after.traverse(o=>{if(o.name===NAME)actual++;});assert.equal(actual,3);
  for(const bearing of [0,120,240]){const {contacts}=validateBody(shoulder(after,bearing),bearing,false);t.diagnostic(`Full ${bearing}° direct triangle-edge intersections ${JSON.stringify(contacts)}`);}
});

test('full and compact hinge surfaces preserve exact seats and rotate into each primary port',t=>{
  const model=buildDocking(materials(),{fitHinge:true,previewHinge:true});model.updateWorldMatrix(true,true);
  const bodies=[0,120,240].map(b=>{const {body,contacts}=validateBody(shoulder(model,b),b,true);t.diagnostic(`Preview ${b}° direct triangle-edge intersections ${JSON.stringify(contacts)}`);return body;});
  for(const [i,b] of bodies.entries()){
    assert.deepEqual(b.geometry.attributes.position.array,bodies[0].geometry.attributes.position.array);
    assert.deepEqual(b.geometry.index.array,bodies[0].geometry.index.array);
    for(let j=0;j<b.geometry.attributes.position.count;j++)assert(world(b,j).distanceTo(worldVector(world(bodies[0],j).toArray(),[0,120,240][i]))<.0002);
  }
  assert.equal(bodies.reduce((sum,o)=>sum+o.geometry.index.count/3,0),480);
});
