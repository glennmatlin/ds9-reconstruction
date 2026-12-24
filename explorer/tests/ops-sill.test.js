import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {sightAngles} from '../src/lookout-band.js';
import {fitOpsSill} from '../src/ops-sill.js';
import {materials} from '../src/station.js';
import sill from '../blender/src/exterior-ops-sill.json' with {type:'json'};

test('each fitted gallery sill reaches the pressure shell, with both metal finishes and clear glazing',t=>{
  const m=materials(),core=buildCore(m,{preview:true,includeShoulder:false});
  const deck=core.getObjectByName('Promenade and upper core');
  const pieces=fitOpsSill(deck,m),shell=deck.getObjectByName('Upper core pressure shell');
  core.updateMatrixWorld(true);
  assert.deepEqual(pieces.map(o=>o.material.name),['Titanium','Pale alloy']);
  assert.deepEqual(pieces.map(o=>o.geometry.index.count/3),[1250,450]);
  const ray=new Raycaster(),edges=new Set();
  let seats=0;
  for(const [id,theta] of sightAngles.flat().entries()){
    const native=sill.radiusHeightOffset.map(([r,z,offset])=>
      new Vector3(r*Math.cos(theta-offset),z,r*Math.sin(theta-offset)));
    const world=[];
    for(const [part,triangles] of [sill.casting,sill.bevel].entries()){
      const g=pieces[part].geometry;
      for(const [i,idx] of triangles.flat().entries()){
        const p=new Vector3().fromBufferAttribute(g.attributes.position,id*triangles.length*3+i);
        assert.ok(p.distanceTo(native[idx])<.00001);
        world[idx]=p.applyMatrix4(pieces[part].matrixWorld);
      }
    }
    for(const [a,b] of [[0,4],[1,5],[2,6],[3,7]]){
      ray.set(world[a],world[b].clone().sub(world[a]).normalize());
      ray.far=world[a].distanceTo(world[b]);
      const hit=ray.intersectObject(shell,false)[0];
      assert.ok(hit&&hit.point.y>=62.12&&hit.point.y<64.07);
      seats++;
    }
    const outward=new Vector3(Math.cos(theta),0,Math.sin(theta));
    for(const z of [64.83,67.62]){
      ray.set(outward.clone().multiplyScalar(70).setY(z),outward);
      ray.far=9;
      assert.equal(ray.intersectObjects(pieces,false).length,0);
    }
  }
  for(const [a,b,c] of [...sill.casting,...sill.bevel])for(const key of [a+':'+b,b+':'+c,c+':'+a]){
    assert.ok(!edges.has(key));edges.add(key);
  }
  for(const key of edges)assert.ok(edges.has(key.split(':').reverse().join(':')));
  assert.equal(seats,200);
  t.diagnostic(seats+' pressure contacts, 100 open center and bottom-edge rays');
});
