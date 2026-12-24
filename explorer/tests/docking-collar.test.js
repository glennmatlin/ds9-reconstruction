import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {primaryCollar} from '../src/docking-collar.js';
import {primary} from '../src/primary-plan.js';
import {materials} from '../src/station.js';

const at=(angle)=>new Vector3(Math.cos(angle),0,Math.sin(angle));
const faceRadius=primary.face,centerY=1.92;
const angles=[0,2*Math.PI/3,4*Math.PI/3];

for(const [i,angle] of angles.entries()){
  test('primary collar '+(i+1)+' fits the ring and seals the interior approach',()=>{
    const parent=new Group(),out=at(angle),tangent=new Vector3(-out.z,0,out.x);
    const collar=primaryCollar(parent,materials(),angle,faceRadius,centerY);
    parent.updateMatrixWorld(true);
    let maximumRadius=0,span=0,minY=Infinity,maxY=-Infinity;
    const point=new Vector3();
    parent.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const {position}=mesh.geometry.attributes;
      for(let j=0;j<position.count;j++){
        point.fromBufferAttribute(position,j).applyMatrix4(mesh.matrixWorld);
        maximumRadius=Math.max(maximumRadius,Math.hypot(point.x,point.z));
        span=Math.max(span,Math.abs(point.dot(tangent)));
        minY=Math.min(minY,point.y);
        maxY=Math.max(maxY,point.y);
      }
    });
    assert.ok(Math.abs(maximumRadius-primary.jawRadius)<.002&&span<=58&&minY>=-24&&maxY<=24,
      JSON.stringify({maximumRadius,span,minY,maxY}));
    assert.ok(span>50&&maxY-minY>36.7);

    const gate=collar.getObjectByName('Closed 81.5 by 36.7 metre swing panel');
    const extent=new Box3().setFromBufferAttribute(gate.geometry.attributes.position).getSize(point);
    assert.ok(Math.abs(extent.z-81.5)<.0001&&Math.abs(extent.y-36.7)<.0001);
    const ray=new Raycaster(),origin=new Vector3();
    for(const y of [-.39,.50,centerY,3.52,4.09])for(const t of [-2.59,-1,0,1,2.59]){
      origin.copy(out).multiplyScalar(primary.seal-.17).addScaledVector(tangent,t);
      origin.y=y;
      ray.set(origin,out);
      const first=ray.intersectObject(collar,true)[0];
      assert.equal(first?.object.name,'Closed primary transfer pressure seal',
        'Unexpected surface at the inner berth approach '+[y,t]);
      assert.ok(first.distance>.145&&first.distance<.19);
    }
    const inward=out.clone().negate();
    for(const d of [-6.8,0,6.8]){
      origin.copy(out).multiplyScalar(728);
      origin.y=centerY+d;
      ray.set(origin,inward);
      const first=ray.intersectObject(collar,true)[0];
      assert.match(first?.object.name??'',/seal rib|seal face|pressure seal/,
        'Closed hatch should remain at the back of the '+d+' m bore sample');
    }
    origin.y=centerY+7.06;
    ray.set(origin,inward);
    const lip=ray.intersectObject(collar,true)[0];
    assert.equal(lip?.object.name,'15.24 metre transfer tunnel exterior');
    const radius=lip.point.dot(out);
    assert.ok(Math.abs(radius-677.65)<.001,'The stowed flange must end at the measured lip');
    assert.ok(Math.abs(radius-(primary.seal+.55)-2.60)<.001,'Keep the full recess in front of the receiver');
  });
}
