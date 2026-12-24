import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {crawlEye,crawlHeight} from '../src/crawl.js';
import {interior} from '../src/interior.js';
import {opsAccessCenterline,opsAccessDepth,opsAccessHatches,opsAccessLength,opsAccessRoute} from '../src/ops-access-plan.js';
import {ops,opsHeight} from '../src/ops-layout.js';
import {buildStages} from '../src/station.js';
import {stops,visitorRadius,walker} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const V=(x,y,z)=>new Vector3(x,y,z);
const near=(a,b,e=.004)=>assert.ok(Math.abs(a-b)<e,a+' != '+b);
const geo=interior(),mount=geo.ops,access=mount.getObjectByName('Ops maintenance access');
const doors=geo.roomDoors.filter(door=>door.level===3&&opsAccessHatches.some(({opening})=>
  door.gap.x1===opening[0][0]&&door.gap.z1===opening[0][1]));
const approach=[[0,4.74],[1.36,4.74],[1.36,4.50],[3.22,3.28],[3.54,2.40],[4.04,1.94],[4.9,1.61]];
const movements=[...approach,...opsAccessRoute.slice(1),...approach.slice(0,-1).toReversed()];

function cast(root,point,vector,far){
  const origin=mount.localToWorld(V(...point));
  const dir=V(...vector).transformDirection(mount.matrixWorld);
  return new Raycaster(origin,dir,0,far).intersectObject(root)[0];
}

function samples(path){
  return path.slice(1).flatMap((b,i)=>{
    const a=path[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.08);
    return Array.from({length:steps},(_,j)=>a.map((v,k)=>v+(b[k]-v)*(j+1)/steps));
  });
}

test('the two Ops hatches connect a 1.30 m by 1.40 m passage with real floor, ceiling and crawl clearance',t=>{
  assert.ok(access&&doors.length===2);
  const {value}=buildStages().next();
  assert.equal(value.name,'Core');
  for(const door of doors)door.move(1);
  try{
    mount.updateWorldMatrix(true,true);
    const obstruction=indexStructure(geo.root,value.root);
    const r=visitorRadius;
    for(const [x,z] of samples(movements)){
      const y=opsHeight([x,z]),top=y+crawlHeight(3,[x,z]);
      const volume=clearanceBox(x-r,x+r,y+.043,top,z-r,z+r);
      assert.deepEqual(obstruction(mount.matrixWorld,volume,[],2),[],`Body at ${[x,y,z]}`);
      const bed=cast(mount,[x,y+.094,z],[0,-1,0],.13);
      assert.ok(bed&&Math.abs(bed.point.y-ops.base-y)<.014,'No floor at '+[x,z]);
    }
    for(const [i,[x,z]] of opsAccessCenterline.slice(1).entries()){
      const [a,b]=opsAccessCenterline[i],u=(x+a)/2,d=(z+b)/2;
      const len=Math.hypot(x-a,z-b),nx=-(z-b)/len,nz=(x-a)/len;
      const low=cast(mount,[u,ops.wing+.072,d],[0,1,0],1.48);
      assert.ok(low,'No physical ceiling on leg '+i);
      near(low.point.y-ops.base-ops.wing,1.40);
      const l=cast(access,[u,ops.wing+.80,d],[nx,0,nz],1.08);
      const r=cast(access,[u,ops.wing+.80,d],[-nx,0,-nz],1.08);
      assert.ok(l&&r&&l.distance+r.distance>=1.29,'Insufficient passage width on leg '+i);
    }
    for(const {id,center,out,tangent} of opsAccessHatches){
      const u=id==='A'?-.73:.73;
      const ahead=center.map((v,i)=>v-out[i]*.80+tangent[i]*u);
      near(opsAccessDepth(ahead),-Math.hypot(.80,.08));
      near(opsAccessDepth(center.map((v,i)=>v+out[i]*.32)),.32);
    }
    assert.equal(opsAccessDepth([0,4.74]),-Infinity);
    t.diagnostic(opsAccessLength.toFixed(2)+' m threshold-to-threshold');
  }finally{
    for(const door of doors)door.move(0);
  }
});

test('the walker enters both moving hatches, reverses smoothly and returns standing to Ops',()=>{
  const w=walker(geo),keys=new Set();
  const start=stops.findIndex(s=>s.name==='Ops');
  assert.ok(start>=0);
  w.jump(start);
  const open=new Set(),closed=[];
  for(const {id} of opsAccessHatches){
    const hatch=access.getObjectByName('Ops access hatch '+id);
    const leaf=hatch.getObjectByName('Retracting maintenance panel');
    assert.equal(leaf.position.y,0);
    closed.push(leaf);
  }
  let crouched=0;
  function follow(path){
    for(const p of path){
      for(let i=0;i<440&&Math.hypot(w.point[0]-p[0],w.point[1]-p[1])>.007;i++){
        const before=w.camera.position.y;
        w.update(keys,.04,p);
        const y=w.camera.position.y;
        assert.ok(Math.abs(y-before)<.10,'Eye jumped at '+w.point);
        assert.equal(w.floor,3);
        near(y,ops.base+opsHeight(w.point)+crawlEye(3,w.point));
        near(w.bodyHeight,crawlHeight(3,w.point));
        if(opsAccessDepth(w.point)>.25){
          crouched++;
          near(w.eyeHeight,.94);
          near(w.bodyHeight,1.22);
          assert.equal(w.place,'Ops access tunnel');
        }
        for(const leaf of closed)if(leaf.position.y>1.43)open.add(leaf);
      }
      assert.ok(Math.hypot(w.point[0]-p[0],w.point[1]-p[1])<.009,'Blocked en route to '+p+' at '+w.point);
    }
  }
  follow(movements);
  follow(movements.toReversed());
  assert.equal(open.size,2);
  assert.ok(crouched>100);
  near(w.eyeHeight,1.64);
  near(w.bodyHeight,2.05);
  assert.equal(w.place,'Ops');
  for(const leaf of closed)assert.equal(leaf.position.y,0);
});
