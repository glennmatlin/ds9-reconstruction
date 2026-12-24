import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {axialCell,axialPreviewCell,axialRows,axialChannels} from '../src/axial-nozzle.js';
import {exhaustProfile} from '../src/reactor-shell.js';
import {materials} from '../src/station.js';
import {buildCore} from '../src/core.js';
import {batch} from '../src/parts.js';

function manifold(geometry){
  const ids=geometry.index.array,edges=new Map(),p=geometry.attributes.position;
  const origin=new T.Vector3().fromBufferAttribute(p,0);let volume=0;
  for(let i=0;i<ids.length;i+=3){
    const face=Array.from(ids.slice(i,i+3));const [a,b,c]=face.map(v=>new T.Vector3().fromBufferAttribute(p,v).sub(origin));
    assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).lengthSq()>1e-12);
    volume+=a.dot(b.cross(c))/6;
    for(let j=0;j<3;j++){const x=face[j],y=face[(j+1)%3],key=`${x}/${y}`;assert.equal(edges.get(key),undefined);edges.set(key,true);}
  }
  for(const key of edges.keys()){const [a,b]=key.split('/');assert.ok(edges.has(`${b}/${a}`));}
  assert.ok(volume>0);
}

test('closed rounded bezel, glazing and two bars preserve outward solid topology',()=>{
  assert.equal(axialRows.length,3);
  for(const row of axialRows){
    const {bezel,glass,bars}=axialCell(exhaustProfile,row);
    assert.equal(bars.length,2);
    for(const g of [bezel,glass,...bars,axialPreviewCell(exhaustProfile,row)])manifold(g);
  }
});

test('browser low detail retains exactly the former 432 axial triangles with a seated closed insert',()=>{
  const root=new T.Group(),m=materials();axialChannels(root,m,exhaustProfile,true);
  assert.equal(root.children.length,36);
  for(const mesh of root.children){assert.equal(mesh.geometry.index.count/3,12);assert.ok(Math.abs(mesh.rotation.y+mesh.userData.axial.column*Math.PI/6)<1e-12);manifold(mesh.geometry);}
  const whole=batch(root);let count=0;whole.traverse(o=>{if(o.isMesh)count+=o.geometry.index.count/3;});assert.equal(count,432);
});



test('full, compact and film intake take their separate intended geometry paths',()=>{
  const paths=[
    [{fitCoreCastings:false,preview:false},[['Recessed channel bezel',216],['Axial channel',216]]],
    [{fitCoreCastings:true,preview:false},[['Axial bezel',10368],['Axial channel',3456],['Axial glazing bar',864]]],
    [{fitCoreCastings:false,preview:true},[['Axial channel preview',432]]],
    [{fitCoreCastings:true,preview:true},[['Axial channel preview',432]]],
  ];
  for(const [options,counts] of paths){
    const root=buildCore(materials(),options),actual=new Map();
    root.getObjectByName('Lower core and fusion reactor').traverse(mesh=>{
      if(!mesh.isMesh||!['Recessed channel bezel','Axial bezel','Axial channel','Axial glazing bar','Axial channel preview'].includes(mesh.name))return;
      actual.set(mesh.name,(actual.get(mesh.name)||0)+mesh.geometry.index.count/3);
    });
    assert.deepEqual(Array.from(actual),counts);
  }
});
