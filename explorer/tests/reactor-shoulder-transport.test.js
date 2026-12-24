import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {materials,station} from '../src/station.js';
import {advanceReactorShoulder,shoulderFamilies} from '../src/reactor-shoulder-transport.js';

for(const preview of [false,true]){
  test('all six upper reactor seats stay attached, preview='+preview,()=>{
    const core=buildCore(materials(),{preview});
    const group=core.getObjectByName('Lower core and fusion reactor');
    const positions=group.children.map(m=>m.geometry?.attributes.position.array.slice());
    advanceReactorShoulder(core);
    core.updateMatrixWorld(true);
    const posts=group.children.filter(o=>o.name==='Reactor collar support');
    const upper=group.getObjectByName('Angular lower shoulder and neck');
    const lower=group.getObjectByName('Fusion reactor saucer and dish');
    const ray=new Raycaster();
    let upperMinimum=Infinity,lowerMinimum=Infinity,seen=0;
    for(const mesh of group.children){
      if(mesh.isMesh&&!shoulderFamilies.has(mesh.name))
        assert.deepEqual(mesh.geometry.attributes.position.array,positions[group.children.indexOf(mesh)]);
    }
    for(const post of posts){
      const profile=post.geometry.parameters.points;
      for(const [point,skin,sign] of [[profile[0],lower,-1],[profile.at(-1),upper,1]]){
        for(let j=0;j<48;j++){
          const a=j*Math.PI/24;
          const origin=new Vector3(point.x*Math.sin(a),-95,point.x*Math.cos(a)).add(post.position);
          ray.set(origin,new Vector3(0,sign,0));
          const hit=ray.intersectObject(skin,false)[0];
          assert.ok(hit,'absent skin at '+origin.toArray());
          const overlap=(point.y-hit.point.y)*sign;
          assert.ok(overlap>.02,'failed seat overlap '+overlap);
          if(sign>0)upperMinimum=Math.min(upperMinimum,overlap);
          else lowerMinimum=Math.min(lowerMinimum,overlap);
          seen++;
        }
      }
    }
    assert.equal(seen,576);
    assert.ok(upperMinimum>.80&&upperMinimum<.83,upperMinimum);
    assert.ok(lowerMinimum>.02);
  });
}

test('compact station retains draw counts, material identity, topology and protected components',()=>{
  const control=station({finishReactorShoulder:false}),next=station();
  const objects=root=>{
    const parts=[];
    root.traverse(mesh=>{if(mesh.isMesh)parts.push(mesh)});
    return parts;
  };
  const a=objects(control),b=objects(next);
  assert.deepEqual(a.map(m=>m.name),b.map(m=>m.name));
  let triangles=0,changed=0;
  for(const [i,mesh] of a.entries()){
    const name=mesh.name,n=b[i],g=mesh.geometry,ng=n.geometry;
    assert.deepEqual(ng.index.array,g.index.array);
    assert.equal(n.material.name,mesh.material.name);
    triangles+=ng.index.count/3;
    if(!name.startsWith('Lower core and fusion reactor / ')){
      assert.deepEqual(ng.attributes.position.array,g.attributes.position.array);
    }else{
      for(let i=0;i<g.attributes.position.count;i++){
        const r=Math.hypot(g.attributes.position.getX(i),g.attributes.position.getZ(i));
        const previous=g.attributes.position.getY(i),after=ng.attributes.position.getY(i);
        assert.ok(Math.abs(ng.attributes.position.getX(i)-g.attributes.position.getX(i))<2e-5);
        assert.ok(Math.abs(ng.attributes.position.getZ(i)-g.attributes.position.getZ(i))<2e-5);
        if(Math.abs(after-previous)>1e-5){
          assert.ok(r>57.19&&r<77.13&&previous>=-75.71&&previous<=-52.79);
          assert.ok(after>=previous&&after-previous<=6.001);
          changed++;
        }
      }
    }
  }
  assert.ok(changed>500);
  assert.ok(a.length<180&&triangles<500000);
  console.log({draws:a.length,triangles,raisedVertices:changed});
});
