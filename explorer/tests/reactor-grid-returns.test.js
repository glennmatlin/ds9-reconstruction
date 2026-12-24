import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3,Ray} from 'three';
import {buildCore} from '../src/core.js';
import {materials} from '../src/station.js';
import {advanceReactorShoulder} from '../src/reactor-shoulder-transport.js';
import {fitInspectionReturns} from '../src/reactor-grid-returns.js';

function segmentHits(a,b,mesh){
  const g=mesh.geometry,ids=g.index.array;
  const p=g.attributes.position,v=i=>new Vector3().fromBufferAttribute(p,ids[i]);
  const ray=new Ray(a,b.clone().sub(a).normalize()),point=new Vector3();
  for(let i=0;i<ids.length;i+=3){
    if(ray.intersectTriangle(v(i),v(i+1),v(i+2),false,point)&&a.distanceTo(point)<=a.distanceTo(b))return true;
  }
  return false;
}

test('all six inspection grids return to the pressure wall and retain both rows of six',()=>{
  const m=materials(),core=buildCore(m,{preview:true});
  advanceReactorShoulder(core);
  const reactor=core.getObjectByName('Lower core and fusion reactor');
  const shell=reactor.getObjectByName('Angular lower shoulder and neck');
  const faces=reactor.children.filter(t=>t.name==='Inspection panel bed'||t.name==='Inspection panel');
  const stock=faces.map(t=>t.geometry.attributes.position.array.slice());
  const folds=fitInspectionReturns(core,m);
  assert.equal(folds.material,m.dark);
  assert.equal(faces.length,78);
  assert.equal(folds.geometry.index.count/3,78);
  let bed;
  for(const [i,face] of faces.entries()){
    assert.deepEqual(face.geometry.attributes.position.array,stock[i]);
    if(i%13===0)bed=face;
    assert.equal(face.name,i%13===0?'Inspection panel bed':'Inspection panel');
    const support=i%13===0?shell:bed;
    const read=j=>new Vector3().fromBufferAttribute(folds.geometry.attributes.position,i*3+j);
    const tip=read(2);
    assert.ok(Math.hypot(tip.x,tip.z)>91.27);
    for(const j of [0,1]){
      const edge=read(j);
      assert.deepEqual(edge,new Vector3().fromBufferAttribute(face.geometry.attributes.position,1-j));
      assert.ok(segmentHits(edge,tip,support),'lost inspection return '+i);
      const offset=edge.clone().setY(0).normalize().multiplyScalar(1);
      assert.ok(!segmentHits(edge.clone().add(offset),tip.clone().add(offset),support));
      if(i%13)assert.ok(!segmentHits(edge,tip,shell));
    }
  }
});
