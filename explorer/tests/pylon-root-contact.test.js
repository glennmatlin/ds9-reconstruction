import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Ray,Triangle,Vector3} from 'three';
import {buildPylons} from '../src/pylons.js';
import {materials} from '../src/station.js';
import {rootPanels} from '../src/pylon-foot.js';
test('Every compact physical pylon foot and access cover has exact triangle contacts with its actual carriers',()=>{
  const model=buildPylons(materials(),{pocketDetail:'preview',fitRootCladding:true});
  model.updateMatrixWorld(true);
  const upper=model.getObjectByName('Upper docking pylon 1');
  const named=name=>upper.children.filter(mesh=>mesh.name===name);
  const plates=named('Stepped pylon root plates');
  const feet=named('Flared pylon foot');
  const pressure=named('Tapered curved hull');
  function triangles(mesh){
   const g=mesh.geometry,index=g.index?.array,p=g.attributes.position;
   const count=index?.length??p.count,faces=[];
   for(let i=0;i<count;i+=3){
    const xyz=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,index?index[i+j]:i+j));
    faces.push({xyz,box:new Box3().setFromPoints(xyz),triangle:new Triangle(...xyz)});
   }
   return faces;
  }
  const ground=pressure.flatMap(triangles), shoes=feet.flatMap(triangles);
  const ray=new Ray(),vector=new Vector3(),hit=new Vector3();
  function crosses(x,y){
   for(let i=0;i<3;i++){
     const a=x.xyz[i],b=x.xyz[(i+1)%3],length=vector.subVectors(b,a).length();
     if(length<=1e-9)continue;
     ray.set(a,vector.divideScalar(length));
     const p=ray.intersectTriangle(y.triangle.a,y.triangle.b,y.triangle.c,false,hit);
     if(p&&p.distanceTo(a)<=length+1e-6)return true;
   }
   return false;
  }
  function contacts(a,b){
   let pairs=0;
   for(const x of a)for(const y of b){
     if(!x.box.intersectsBox(y.box))continue;
     if(crosses(x,y)||crosses(y,x))pairs++;
   }
   return pairs;
  }
  const result=[];
  for(const sign of [-1,1]){
   const foot=shoes.filter(t=>sign*t.triangle.getMidpoint(new Vector3()).z>0);
   const pairs=contacts(foot,ground);assert.ok(pairs>0,'floating foot');
   result.push({side:sign,footToPressure:pairs});
   for(const [n,panel] of rootPanels.entries()){
     const lo=panel[0][0],hi=panel.at(-1)[0];
     const parts=plates.flatMap(triangles).filter(t=>{const c=t.triangle.getMidpoint(new Vector3());return c.y>=lo&&c.y<=hi&&sign*c.z>0;});
     const toFoot=contacts(parts,foot),toPressure=contacts(parts,ground);
     assert.ok(toFoot+toPressure>0,'floating panel '+n);
     result.push({side:sign,panel:n+1,toFoot,toPressure});
   }
  }
  for(const axis of model.children)for(const blade of axis.children){
   for(const name of ['Flared pylon foot','Tapered curved hull','Stepped pylon root plates']){
    const actual=blade.children.filter(mesh=>mesh.name===name);
    const expected=named(name);
    assert.equal(actual.length,expected.length);
    for(const [i,m] of actual.entries()){
     assert.deepEqual(m.geometry.attributes.position.array,expected[i].geometry.attributes.position.array);
     assert.deepEqual(m.geometry.index?.array,expected[i].geometry.index?.array);
    }
   }
  }
  console.log(result);
});
