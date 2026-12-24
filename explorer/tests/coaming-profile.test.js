import {compactDraws,compactTriangles} from './exterior-topology.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Triangle,Vector3} from 'three';
import {landings,top} from '../src/hangar-layout.js';
import {collar,slideRoof,narrowCoamingZ,coverTop} from '../src/launch-roof.js';
import {station,materials} from '../src/station.js';
import {assembledStation} from '../src/assembled-station.js';

function fixed(frame){return frame.children.filter(o=>o.isMesh);}
function roof(frame){return frame.children.find(o=>o.isGroup);}
function expectedRadial(z){return Math.abs(z)<=11.25?z:Math.sign(z)*(11.25+(Math.abs(z)-11.25)*3.25/10.93);}

const coverHeight=y=>18.02+(y-18.02)*(coverTop-18.02)/(top-18.02);
function expectedHeight(name,y){
  if(name==='Oxidized metal'&&Math.abs(y-coverHeight(22))<.0001)return 20.733;
  if(name==='Recess'&&Math.abs(y-coverHeight(22.192))<.0001)return 20.764;
  return y;
}
function compareGeometry(before,after,transport){
  const a=before.geometry,b=after.geometry;
  assert.equal(before.name,after.name);
  assert.equal(before.material.name,after.material.name);
  assert.deepEqual(before.position.toArray(),after.position.toArray());
  assert.deepEqual(before.quaternion.toArray(),after.quaternion.toArray());
  assert.deepEqual(a.index.array,b.index.array);
  assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes));
  for(const [key,value] of Object.entries(a.attributes)){
    if(key!=='position'||!transport){assert.deepEqual(value.array,b.attributes[key].array);continue;}
    const next=b.attributes.position;
    for(let i=0;i<value.count;i++){
      assert.equal(next.getX(i),value.getX(i));
      assert.ok(Math.abs(next.getY(i)-expectedHeight(before.material.name,value.getY(i)))<.000002);
      assert.ok(Math.abs(next.getZ(i)-expectedRadial(value.getZ(i)))<.000002);
      if(Math.abs(value.getZ(i))<=11.25)assert.equal(next.getZ(i),value.getZ(i));
    }
  }
}

test('fixed compact coamings change only the radial overhang and the two identified lower planes',()=>{
  assert.equal(narrowCoamingZ(11.25),11.25);
  assert.equal(narrowCoamingZ(-11.25),-11.25);
  assert.equal(narrowCoamingZ(22.18),14.5);
  assert.equal(narrowCoamingZ(-22.18),-14.5);
  const m=materials();
  for(const {letter,pose} of landings)for(const moving of [true,false]){
    const before=collar(m,pose,letter,moving,true,true,false);
    const after=collar(m,pose,letter,moving,true,true,true);
    assert.deepEqual(before.position.toArray(),after.position.toArray());
    assert.deepEqual(before.quaternion.toArray(),after.quaternion.toArray());
    const v=fixed(before),w=fixed(after);
    const priorA=fixed(collar(m,pose,letter,moving,true,true,true,false));
    let raised=0;
    for(const [i,mesh] of priorA.entries()){
      const old=mesh.geometry.attributes.position,next=w[i].geometry.attributes.position;
      for(let k=0;k<old.count;k++){
        assert.equal(next.getX(k),old.getX(k));
        assert.equal(next.getZ(k),old.getZ(k));
        assert.ok(Math.abs(next.getY(k)-expectedHeight(mesh.material.name,old.getY(k)))<.000002);
        if(next.getY(k)!==old.getY(k))raised++;
      }
    }
    assert.ok(raised>0);
    assert.equal(v.length,w.length);
    for(const [i,mesh] of v.entries())compareGeometry(mesh,w[i],true);
    const old=roof(before),next=roof(after);
    for(const [i,leaf] of old.children.entries()){
      assert.equal(leaf.children.length,next.children[i].children.length);
      for(const [j,mesh] of leaf.children.entries())compareGeometry(mesh,next.children[i].children[j],false);
    }
    for(let i=0;i<=100;i++){
      slideRoof(old,i/100);slideRoof(next,i/100);
      assert.deepEqual(old.children.map(o=>o.position.toArray()),next.children.map(o=>o.position.toArray()));
    }
    const stock=collar(m,pose,letter,moving,false,false,false),native=collar(m,pose,letter,moving,false,false,true);
    for(const [i,mesh] of fixed(stock).entries())compareGeometry(mesh,fixed(native)[i],false);
  }
});

function triangles(meshes){
  const result=[];
  for(const mesh of meshes){
    const {geometry}=mesh,ids=geometry.index.array,p=geometry.attributes.position;
    for(let j=0;j<ids.length;j+=3){
      const [a,b,c]=[0,1,2].map(i=>new Vector3().fromBufferAttribute(p,ids[j+i]));
      result.push(new Triangle(a,b,c));
    }
  }
  return result;
}

test('the transported fixed coaming preserves the actual leaf sweep clearance in all six bays',t=>{
  const m=materials();
  const reports={};
  for(const {letter,pose} of landings){
    const before=collar(m,pose,letter,true,true,true,false);
    const after=collar(m,pose,letter,true,true,true,true);
    for(const frame of [before,after]){frame.position.set(0,0,0);frame.rotation.set(0,0,0);}
    const a=triangles(fixed(before)),b=triangles(fixed(after));
    const control=roof(before),candidate=roof(after);
    let intersections=0;
    let maxLeafRadial=0;
    for(let i=0;i<=100;i++){
      slideRoof(control,i/100);slideRoof(candidate,i/100);
      control.updateMatrixWorld(true);candidate.updateMatrixWorld(true);
      for(const [j,leaf] of candidate.children.entries()){
        const bounds=new Box3().setFromObject(leaf,true);
        const original=new Box3().setFromObject(control.children[j],true);
        assert.deepEqual(bounds,original);
        maxLeafRadial=Math.max(maxLeafRadial,Math.abs(bounds.min.z),Math.abs(bounds.max.z));
        assert.ok(maxLeafRadial<11.25);
        const old=a.some(face=>original.intersectsTriangle(face));
        const next=b.some(face=>bounds.intersectsTriangle(face));
        assert.equal(next,old,letter+' shifted leaf collision at '+i/100);
        if(next)intersections++;
      }
    }
    reports[letter]={states:101,leaves:4,maxLeafRadial,originalAndCandidateIntersections:intersections};
  }
  t.diagnostic(JSON.stringify(reports));
});

test('the complete compact station retains its draw and triangle budgets',()=>{
  const model=assembledStation();
  let draws=0,triangles=0;
  model.traverse(o=>{if(o.isMesh){draws++;triangles+=o.geometry.index.count/3;}});
  assert.deepEqual({draws,triangles},{draws:compactDraws,triangles:compactTriangles});
  const native=station({fullDetail:true});
  assert.ok(native.getObjectByName('Bay A dorsal coaming'));
});
