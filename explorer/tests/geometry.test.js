import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3,Raycaster} from 'three';
import {station} from '../src/station.js';
import {padAngles} from '../src/habitat.js';
const profile={overall_diameter:1451.82,pylon_height_total:969.26,upper_core_diameter:285.9,lower_core_diameter:184.46,core_height:368.8};
const root=station();
root.updateMatrixWorld(true);
const part=name=>root.getObjectByName(name);
const height=obj=>new Box3().setFromObject(obj,true).getSize(new Vector3()).y;
const near=(a,b)=>assert.ok(Math.abs(a-b)<0.002, a+' != '+b);
function radius(object){
  let r=0;
  const v=new Vector3();
  object.traverse(o=>{
    if(!o.isMesh)return;
    const {position,normal}=o.geometry.attributes;
    assert.equal(position.count,normal.count);
    assert.ok(normal.array.every(Number.isFinite));
    assert.ok(o.geometry.index.array.every(i=>i<position.count));
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld);
      r=Math.max(r,Math.hypot(v.x,v.z));
    }
  });
  return r;
}
test('station envelope and measured core dimensions survive batching',()=>{
  near(2*radius(root),profile.overall_diameter);
  near(height(root),profile.pylon_height_total);
  near(2*radius(part('Core')),profile.upper_core_diameter);
  near(2*radius(part('Lower core and fusion reactor')),profile.lower_core_diameter);
  const core=new Box3().setFromObject(part('Core'),true);
  near(core.min.y,-207.10);
  near(core.max.y,161.7);
  near(height(part('Core')),368.80);
  near(height(part('Core')),profile.core_height);
  assert.equal(padAngles.length,6);
  assert.equal(new Set(padAngles).size,padAngles.length);
});
test('the three bridge axes reach every principal module and each vertical pair',()=>{
  const ray=new Raycaster();
  for(const a of [0,2*Math.PI/3,4*Math.PI/3]){
    for(const [name,r] of [['Core',70],['Crossovers',308],['Crossovers',569],['Habitat ring',260],['Docking ring',651],['Pylons',643]]) {
      ray.set(new Vector3(r*Math.cos(a),600,r*Math.sin(a)),new Vector3(0,-1,0));
      const hits=ray.intersectObject(part(name));
      assert.ok(hits.length>0,name+' missing at '+a);
      if(name==='Pylons'){
        assert.ok(hits[0].point.y>100);
        assert.ok(hits.at(-1).point.y < -100);
      }
    }
  }
});
test('draw budget and finite bounds',()=>{
  let draws=0,triangles=0;
  root.traverse(o=>{
    if(!o.isMesh)return;
    assert.ok(o.material?.name);
    assert.ok(Number.isFinite(o.geometry.boundingSphere.radius));
    draws++;
    triangles+=o.geometry.index.count/3;
  });
  assert.ok(draws<180 && triangles<500000);
  console.log({draws,triangles});
});
