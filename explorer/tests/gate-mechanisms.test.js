import test from 'node:test';
import assert from 'node:assert/strict';
import {compactDraws,compactTriangles} from './exterior-topology.js';
import {Group,Matrix4,Vector3} from 'three';
import {gateCastings} from '../src/gate-castings.js';
import {addGateCastings} from '../src/gate-mechanisms.js';
import {materials} from '../src/station.js';
import {assembledStation} from '../src/assembled-station.js';

test('gate casting stock and both sets of closed part profiles stay registered',()=>{
  for(const compact of [false,true]){
    const profiles=gateCastings(compact);
    assert.equal(profiles.length,18);
    assert.equal(profiles.flatMap(f=>f.stock).length,20);
    assert.equal(profiles.flatMap(f=>f.parts).length,compact?46:88);
    let total=0;
    for(const family of profiles){
      const names=new Set();
      for(const {name,parent,vertices,triangles,finishes} of family.parts){
        if(parent)assert.ok(names.has(parent),family.label+' / '+parent);
        assert.ok(!names.has(name));names.add(name);
        assert.equal(finishes.length,triangles.length);
        const edges=new Set();
        for(const tri of triangles){
          for(const [i,a] of tri.entries()){
            const b=tri[(i+1)%3];
            assert.ok(a>=0&&a<vertices.length&&a!==b);
            assert.ok(!edges.has(a+'/'+b));
            edges.add(a+'/'+b);
          }
        }
        for(const edge of edges)assert.ok(edges.has(edge.split('/').reverse().join('/')));
        total+=triangles.length;
      }
    }
    assert.equal(total,compact?1064:6680);
  }
});

test('every flat facet follows the same wrapped coordinates on the three docking faces',()=>{
  const dock=new Group(),m=materials();
  addGateCastings(dock,m);
  assert.equal(dock.children.length,9);
  const profiles=gateCastings(true);
  for(let port=0;port<3;port++){
    const rotation=new Matrix4().makeRotationY(-port*2*Math.PI/3);
    const batches=dock.children.slice(port*3,port*3+3);
    const index=new Map(batches.map(mesh=>[mesh,0]));
    for(const family of profiles)for(const part of family.parts){
      for(const [i,tri] of part.triangles.entries()){
        const mesh=batches.find(o=>o.material===m[part.finishes[i]]);
        assert.ok(mesh);
        for(const v of tri){
          const actual=new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,index.get(mesh));
          const expected=new Vector3().fromArray(part.vertices[v]).applyMatrix4(rotation);
          assert.ok(actual.distanceTo(expected)<.0001);
          index.set(mesh,index.get(mesh)+1);
        }
      }
    }
    for(const [mesh,count] of index)assert.equal(count,mesh.geometry.index.count);
  }
});

test('the gate castings stay inside existing station draws and the compact triangle budget',()=>{
  const totals=root=>{
    const draws=[];
    root.traverse(mesh=>{if(mesh.isMesh)draws.push(mesh);});
    return {names:draws.map(o=>o.name),triangles:draws.reduce((total,o)=>total+o.geometry.index.count/3,0)};
  };
  const control=totals(assembledStation({finishGateCastings:false})),next=totals(assembledStation());
  assert.deepEqual(control.names,next.names);
  assert.equal(next.names.length,compactDraws);
  assert.equal(next.triangles-control.triangles,3192);
  assert.equal(next.triangles,compactTriangles);
  assert.ok(next.triangles<500000);
});
