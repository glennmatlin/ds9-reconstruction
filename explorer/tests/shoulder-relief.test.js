import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Vector3} from 'three';
import layout from '../blender/src/s1a-shoulder-relief.json' with {type:'json'};
import {addShoulderRelief} from '../src/shoulder-relief.js';
import {materials} from '../src/station.js';

const all=(family,compact)=>compact?family.compact:family.parts;

test('the four asymmetrical castings retain the original measured controller seats',()=>{
  assert.deepEqual(layout.families.map(f=>f.label),[
    'Upper left shield','Lower left shield','Upper right shield','Lower right shield']);
  for(const compact of [false,true]){
    for(const family of layout.families){
      for(const part of all(family,compact)){
        const edges=new Set();
        let volume=0;
        const origin=new Vector3().fromArray(part.vertices[0]);
        for(const tri of part.triangles){
          for(const [k,a] of tri.entries()){
            const b=tri[(k+1)%3];
            assert.ok(a>=0&&a<part.vertices.length&&a!==b);
            assert.ok(!edges.has(a+'/'+b),part.name);edges.add(a+'/'+b);
          }
          const [a,b,c]=tri.map(i=>new Vector3().fromArray(part.vertices[i]).sub(origin));
          volume+=a.dot(b.cross(c))/6;
        }
        assert.ok(volume>0,part.name);
        for(const edge of edges)assert.ok(edges.has(edge.split('/').reverse().join('/')),part.name);
      }
    }
  }
});

test('all three compact gate shoulders use the exact recorded asymmetric profiles',()=>{
  const root=new Group(),palette=materials();
  addShoulderRelief(root,palette);
  let total=0;
  for(let port=0;port<3;port++){
    const rotation=new Matrix4().makeRotationY(-port*2*Math.PI/3);
    const batches=root.children.slice(port*2,port*2+2);
    const cursor=new Map(batches.map(mesh=>[mesh,0]));
    for(const family of layout.families){
      for(const part of family.compact){
        for(const [i,face] of part.triangles.entries()){
          const mesh=batches.find(m=>m.material===palette[part.finishes[i]]);
          assert.ok(mesh);
          for(const index of face){
            const actual=new Vector3().fromBufferAttribute(mesh.geometry.attributes.position,cursor.get(mesh));
            const expected=new Vector3().fromArray(part.vertices[index]).applyMatrix4(rotation);
            assert.ok(actual.distanceTo(expected)<.0001);
            cursor.set(mesh,cursor.get(mesh)+1);
          }
          total++;
        }
      }
    }
    for(const [mesh,index] of cursor)assert.equal(index,mesh.geometry.index.count);
  }
  assert.equal(total,312);
});

test('the shoulder relief stays within both compact geometry budgets',async()=>{
  const {assembledStation}=await import('../src/assembled-station.js');
  function totals(root){
    const names=[];
    let triangles=0;
    root.traverse(mesh=>{
      if(mesh.isMesh){
        names.push(mesh.name);
        triangles+=mesh.geometry.index.count/3;
      }
    });
    return {names,triangles};
  }
  for(const rebuildHabitatCaps of [true,false]){
    const base=totals(assembledStation({finishShoulderRelief:false,rebuildHabitatCaps}));
    const next=totals(assembledStation({rebuildHabitatCaps}));
    assert.deepEqual(base.names,next.names);
    assert.equal(next.triangles-base.triangles,312);
    assert.ok(next.triangles<500000);
  }
});
