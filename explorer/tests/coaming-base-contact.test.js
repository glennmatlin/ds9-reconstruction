import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Ray,Triangle,Vector3} from 'three';
import {landings,top} from '../src/hangar-layout.js';
import {collar,coverTop,slideRoof} from '../src/launch-roof.js';
import {materials,station} from '../src/station.js';

const fixed=root=>root.children.filter(o=>o.isMesh);
const roof=root=>root.children.find(o=>o.isGroup);
const beforeHeight=18.02+(22-18.02)*(coverTop-18.02)/(top-18.02);
const eq=(a,b)=>Math.abs(a-b)<.0001;

function face(mesh,j){
  const ids=mesh.geometry.index.array,p=mesh.geometry.attributes.position;
  return new Triangle(...[0,1,2].map(i=>new Vector3().fromBufferAttribute(p,ids[j+i])));
}
function key(face){
  return [face.a,face.b,face.c].map(p=>p.toArray().join(',')).sort().join('/');
}
function targetBodies(frame,topHeight,material){
  const mesh=fixed(frame).find(o=>o.material.name===material);
  assert.ok(mesh);
  const ids=mesh.geometry.index.array,output=[];
  assert.equal(ids.length%36,0);
  for(let i=0;i<ids.length;i+=36){
    const faces=Array.from({length:12},(_,j)=>face(mesh,i+3*j));
    const box=new Box3();
    for(const tri of faces)for(const p of [tri.a,tri.b,tri.c])box.expandByPoint(p);
    if(eq(box.max.y,topHeight))output.push({box,faces});
  }
  assert.equal(output.length,4,material+' expected base bodies');
  return output;
}

function compactFaces(frame,material){
  const mesh=fixed(frame).find(o=>o.material.name===material);
  const result=new Set();
  for(let i=0;i<mesh.geometry.index.count;i+=3)result.add(key(face(mesh,i)));
  return result;
}

function stockTriangles(mesh,pose){
  const inverse=new Matrix4().makeRotationY(pose.angle).setPosition(pose.x,0,pose.z).invert();
  const matrix=inverse.multiply(mesh.matrixWorld);
  const region=new Box3(new Vector3(-25,17,-15),new Vector3(25,21,15));
  const positions=mesh.geometry.attributes.position.clone().applyMatrix4(matrix);
  const ids=mesh.geometry.index.array,result=[];
  for(let j=0;j<ids.length;j+=3){
    const triangle=new Triangle(...[0,1,2].map(i=>new Vector3().fromBufferAttribute(positions,ids[j+i])));
    if(region.intersectsTriangle(triangle))result.push(triangle);
  }
  return result;
}

const ray=new Ray(),direction=new Vector3(),point=new Vector3();
function segmentHits(a,b,triangle){
  const length=direction.subVectors(b,a).length();
  if(length<1e-9)return false;
  ray.set(a,direction.divideScalar(length));
  const hit=ray.intersectTriangle(triangle.a,triangle.b,triangle.c,false,point);
  return Boolean(hit&&point.distanceTo(a)<=length+1e-7);
}
function touches(a,b){
  const edges=t=>[[t.a,t.b],[t.b,t.c],[t.c,t.a]];
  return edges(a).some(([p,q])=>segmentHits(p,q,b))||edges(b).some(([p,q])=>segmentHits(p,q,a));
}

test('all 24 actual compact base bodies contact the Titanium cap and retain the parked leaf gap',t=>{
  const model=station(),ring=model.getObjectByName('Habitat ring');
  model.updateMatrixWorld(true);
  const stock=ring.children.find(o=>o.isMesh&&o.name==='Habitat ring / Titanium');
  assert.ok(stock);
  const m=materials(),stats={};
  for(const {letter,pose} of landings){
    const A=collar(m,pose,letter,true,true,false,true,false);
    const B=collar(m,pose,letter,true,true,false,true,true);
    const compact=collar(m,pose,letter,true,true,true,true,true);
    const control=targetBodies(A,beforeHeight,'Oxidized metal');
    const raised=targetBodies(B,20.733,'Oxidized metal');
    const seams=targetBodies(B,20.764,'Recess');
    const candidates=compactFaces(compact,'Oxidized metal');
    const triangles=stockTriangles(stock,pose);
    const contacts=[];
    for(const [i,body] of raised.entries()){
      const support=triangles.filter(tri=>body.box.intersectsTriangle(tri));
      const exposed=body.faces.filter(tri=>candidates.has(key(tri)));
      assert.ok(exposed.length>0);
      const hits=exposed.reduce((count,a)=>count+support.filter(b=>touches(a,b)).length,0);
      assert.ok(hits>0,letter+' base lost direct stock contact '+i);
      const before=control[i];
      assert.equal(before.box.min.y,body.box.min.y);
      assert.equal(before.box.min.x,body.box.min.x);
      assert.equal(before.box.max.x,body.box.max.x);
      assert.equal(before.box.min.z,body.box.min.z);
      assert.equal(before.box.max.z,body.box.max.z);
      const old=before.faces.reduce((count,a)=>count+triangles.filter(b=>touches(a,b)).length,0);
      contacts.push({old,new:hits,stockTriangles:support.length,retainedFaces:exposed.length});
    }
    compact.position.set(0,0,0);compact.rotation.set(0,0,0);
    const covers=roof(compact);
    let minGap=Infinity,checked=0;
    for(let i=0;i<=100;i++){
      slideRoof(covers,i/100);compact.updateMatrixWorld(true);
      for(const leaf of covers.children){
        const bound=new Box3().setFromObject(leaf,true);
        for(const {box} of [...raised,...seams]){
          if(bound.min.x>box.max.x||bound.max.x<box.min.x||
             bound.min.z>box.max.z||bound.max.z<box.min.z)continue;
          const gap=bound.min.y-box.max.y;
          assert.ok(gap>0,letter+' body in leaf path at '+i/100+' gap '+gap);
          minGap=Math.min(minGap,gap);
          checked++;
        }
      }
    }
    assert.ok(checked>0&&minGap>.046);
    stats[letter]={contacts,minGap,leafBodyTests:checked};
  }
  t.diagnostic(JSON.stringify(stats));
});
