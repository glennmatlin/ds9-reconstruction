import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {buildCore} from '../src/core.js';
import {ops} from '../src/ops-layout.js';
import {materials} from '../src/station.js';
import {frame} from '../src/transport.js';

const crown=buildCore(materials()).getObjectByName('Ops and communications crown');
crown.updateMatrixWorld(true);

const ray=new Raycaster(),V=(...p)=>new Vector3(...p);
const turn=2*Math.PI;
const point=(angle,u,r,y)=>V(Math.cos(angle)*r+Math.sin(angle)*u,y,Math.sin(angle)*r-Math.cos(angle)*u);
const hit=(a,b,reach=a.distanceTo(b),component=crown)=>{
  ray.set(a,b.clone().sub(a).normalize());
  ray.near=.0001;ray.far=reach;
  return ray.intersectObject(component);
};
const exterior=(angle,u,y,r,rise=0)=>{
  const from=point(angle,u,36,y+(36-r)*rise),aim=point(angle,u,r,y);
  return hit(from,aim,19)[0];
};
const glass='Command office pressure glass';

test('all eighteen upper rim panels have three visible recessed ports and a continuous web between them',t=>{
  let minDepth=Infinity;
  for(let i=0;i<18;i++){
    const a=Math.PI/2-frame.angle+i*turn/18;
    const web=exterior(a,1.20,106.02,28.60);
    assert.equal(web?.object.name,'Pierced platform facing','Open platform web in sector '+i);
    for(const u of [-2.40,0,2.40]){
      const at=exterior(a,u,106.02,28.37);
      const above=exterior(a,u,106.02,28.37,.22);
      assert.equal(at?.object.name,'Rim port backing','Flat sightline at '+[i,u]);
      assert.equal(above?.object.name,'Rim port backing','Elevated sightline at '+[i,u]);
      const recess=at.distance-web.distance;
      assert.ok(recess>.205&&recess<.261,'Recessed depth at '+[i,u,recess]);
      minDepth=Math.min(minDepth,recess);
    }
    const lower=exterior(a,0,101.0,28.58,.13);
    assert.equal(lower?.object.name,'Lower apron recessed service panel');
  }
  t.diagnostic('Fifty-four first hits on dark port backs, each '+minDepth.toFixed(3)+' m or more behind the facing');
});

test('broad crown panels, dressed lip and recessed platform hardware are exposed in oblique views',()=>{
  let drums=0;
  for(let i=0;i<12;i++){
    const a=i*turn/12;
    for(const [y,r] of [[116.7,19.25],[117.72,18.6]]){
      assert.equal(exterior(a,0,y,r,.20)?.object.name,'Broad inset crown face','Crown panel at '+[i,y]);
    }
    assert.equal(exterior(a,.75,117.72,18.75,.15)?.object.name,'Raised crown panel channel');
    assert.equal(exterior(a,0,113.82,21.79,.13)?.object.name,'Crown skirt dressed lip');
    const gap=exterior(a,1.54,111.43,23,.16);
    if(gap?.object.name==='Crown equipment drum hub'){
      const housing=exterior(a,-1.54,111.43,22.70,.16);
      assert.equal(housing?.object.name,'Recessed crown equipment housing');
      drums++;
    }else{
      assert.ok(Math.abs(Math.sin((a+frame.angle-Math.PI/2)/2))<.15);
      assert.equal(gap?.object.name,'Ops roof and seat');
    }
  }
  assert.equal(drums,11);
  let recesses=0;
  for(let i=0;i<18;i++){
    const a=Math.PI/2-frame.angle+i*turn/18;
    for(const u of [-.34,.34]){
      const throat=exterior(a,u,109.20,23.08,.16);
      if(throat?.object.name==='Curved platform recess')recesses++;
      else{
        assert.ok(Math.abs(Math.sin((a+frame.angle-Math.PI/2)/2))<.01);
        assert.equal(throat?.object.material.name,glass);
      }
    }
  }
  assert.equal(recesses,34);
});

test('the fitted antennae preserve the exterior diameter, office sightlines and pressure gasket',()=>{
  const p=V(),highest={radius:0,y:0};
  crown.traverse(o=>{
    if(!o.isMesh)return;
    const xyz=o.geometry.attributes.position;
    for(let i=0;i<xyz.count;i++){
      p.fromBufferAttribute(xyz,i).applyMatrix4(o.matrixWorld);
      if(p.y>=94&&o.parent.name!=='Service receiver')highest.radius=Math.max(highest.radius,Math.hypot(p.x,p.z));
      highest.y=Math.max(highest.y,p.y);
    }
  });
  assert.ok(Math.abs(highest.radius-29.715)<.001);
  assert.ok(Math.abs(highest.y-161.70)<.001);
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle),floor=ops.base+ops.office;
  const local=(x,y,z)=>V(c*x+s*z,floor+y,c*z-s*x);
  for(const x of [-1.44,-.78,0,.78,1.44])for(const y of [1.86,2.22,2.84,3.42,3.88]){
    const window=hit(local(x,y,34),local(x,y,18))[0];
    assert.equal(window?.object.material.name,glass,'Outside office ray at '+[x,y]);
    for(const [u,z] of [[0,9.75],[-.90,9.56],[.90,9.56],[0,6.72]]){
      const eye=local(u,1.64,z);
      const through=hit(eye,window.point,eye.distanceTo(window.point)+3);
      assert.ok(through.length&&through.every(h=>h.object.material.name===glass),
        'Office ray at '+[u,z,x,y]+' sees '+through.map(h=>h.object.name));
    }
  }
  for(const [x,y] of [[-2.52,2.84],[2.52,2.84],[0,1.58],[0,4.20]]){
    const seal=hit(local(x,y,34),local(x,y,18))[0];
    assert.ok(seal&&!seal.object.material.transparent,'Office surround gap at '+[x,y]);
  }
});
