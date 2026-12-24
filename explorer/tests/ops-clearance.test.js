import {slidePair} from '../src/lift-doors.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {finishes} from '../src/interior-finishes.js';
import {floorGrid} from '../src/map.js';
import {ops,opsHeight} from '../src/ops-layout.js';
import {pitEdge,pitRadius} from '../src/ops-fit.js';
import {buildOpsRoom} from '../src/ops.js';
import {frame,journey,landing,liftPoint} from '../src/transport.js';
import {resolve,visitorRadius} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const geo=interior(),fixed=geo.root.getObjectByName('Promenade architecture');
const {room}=buildOpsRoom(finishes(),()=>{});
room.updateWorldMatrix(true,true);
const V=(x,y,z)=>new Vector3(x,y,z);
const up=V(0,1,0),down=V(0,-1,0);
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const label=p=>p.map(n=>n.toFixed(3)).join(',');
const near=(actual,target,tol=.012,where='')=>assert.ok(Math.abs(actual-target)<=tol,where+' '+actual+' versus '+target);
function trace(parts,origin,dir,far){
  return new Raycaster(origin,dir,0,far).intersectObjects(parts);
}

function aligned(boxPart){
  boxPart.updateWorldMatrix(true,true);
  const local=boxPart.matrixWorld.clone().invert(),bounds=new Box3();
  boxPart.traverse(part=>{
    if(!part.isMesh)return;
    if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
    bounds.union(part.geometry.boundingBox.clone().applyMatrix4(local.clone().multiply(part.matrixWorld)));
  });
  return bounds;
}

function cabPose(end){
  const pose=new Matrix4().makeRotationY(end.angle).setPosition(end.x,end.y,end.z);
  return geo.root.matrixWorld.clone().multiply(pose);
}

function ground(parts,[x,z],height,tolerance){
  const eye=geo.ops.localToWorld(V(x,height+tolerance,z));
  const [hit]=trace(parts,eye,down,2*tolerance+.002);
  assert.ok(hit,'missing floor at '+label([x,height,z]));
  return hit.point.y-ops.base;
}

test('the actual closed cabins sweep through both new Ops shaft openings',()=>{
  const scan=indexStructure(geo.ops,fixed);
  for(const [i,{cab}] of geo.lifts.entries()){
    const {start,end}=journey(0,3,false,i).legs.at(-1);
    near(Math.abs(end.x),4.95,.001);
    near(end.z+frame.radius,-.87,.001);
    near(frame.deck+end.y,106.20,.001);
    near(start.x,end.x,.001);
    near(start.z,end.z,.001);
    const floor=cab.children.find(mesh=>mesh.isMesh&&mesh.position.y<0);
    assert.ok(floor);
    near(Math.abs(end.x+Math.sin(end.angle)*floor.position.z),6.08,.005);
    const volume=aligned(cab).expandByScalar(-.002);
    // At the top of the route the car is upright on a fixed XZ axis.
    // This union catches late clipping by a deck, a rail or a projecting rib.
    volume.min.y-=end.y-start.y;
    assert.deepEqual(scan(cabPose(end),volume),[],'stationary geometry inside cabin sweep '+i);
  }
});

test('both open Ops sills have standing clearance and a fitted route down to the pit',()=>{
  for(const [bank,{cab,shutters,doors,housing}] of geo.lifts.entries()){
    const end=landing(3,bank);
    cab.position.set(end.x,end.y,end.z);cab.rotation.y=end.angle;
    for(const pair of [shutters,doors[3]])slidePair(pair,1);
    geo.root.updateMatrixWorld(true);
    const mask=indexStructure(geo.ops,fixed,housing);
    const r=visitorRadius;
    assert.deepEqual(mask(cabPose(end),clearanceBox(-r,r,.024,2.05,-1.17,1.10)),[],
      'standing volume crosses the open sill at lift '+bank);
    for(const u of [-r,0,r])for(let i=0;i<=33;i++){
      const p=liftPoint(u,-1.08+i*2.18/33,3,bank);
      near(ground([geo.ops,fixed,cab],p,ops.wing,.035),ops.wing,.021,'lift '+bank+' sill at '+label(p));
    }
    const sign=bank?1:-1,start=liftPoint(0,-.99,3,bank),finish=[sign*2.10,ops.liftZ];
    for(const [a,b] of [[start,finish],[finish,start]]){
      assert.ok(distance(resolve(a,[b[0]-a[0],b[1]-a[1]],geo.walls[3]),b)<.005,
        'blocked pit approach at lift '+bank);
    }
    for(let i=0;i<=35;i++){
      const p=[sign*(2.11+1.74*i/35),ops.liftZ],datum=opsHeight(p);
      const bed=ground([geo.ops],p,datum,.167);
      assert.ok(Math.abs(bed-datum)<.166,'side riser at '+label(p));
      assert.equal(trace([geo.ops],geo.ops.localToWorld(V(p[0],bed+.022,p[1])),up,1.98).length,0);
    }
  }
});

test('the central flights and intervening flat landing support the whole standing route',()=>{
  const markers=[[3.01,0],[4.39,ops.wing],[5.10,ops.wing],[6.43,ops.office],[7.15,ops.office]];
  for(const side of [-visitorRadius,0,visitorRadius]){
    let previous=-.01;
    for(let i=0;i<=114;i++){
      const z=2.91+4.24*i/114,p=[side,z];
      const bed=ground([geo.ops],p,opsHeight(p),.173);
      assert.ok(bed>=previous-.035&&bed-previous<=.182,'uneven rise at '+label(p));
      const standing=trace([geo.ops],geo.ops.localToWorld(V(side,bed+.027,z)),up,1.975);
      assert.equal(standing.length,0,'headroom at '+label(p));
      previous=bed;
    }
    for(const [z,expected] of markers){
      near(ground([geo.ops],[side,z],expected,.045),expected,.034,'landing at '+label([side,z]));
    }
  }
  const [rear]=trace([geo.ops],geo.ops.localToWorld(V(0,ops.office+.72,10.75)),
    V(0,0,-1).transformDirection(geo.ops.matrixWorld),.75);
  assert.ok(rear,'office rear bulkhead missing');
  near(geo.ops.worldToLocal(rear.point).z,10.24,.15,'office rear bulkhead');
});

test('the curved pit guards have matching colliders and clear the fitted wing desks',()=>{
  const guards=room.children.filter(node=>node.isMesh&&
    (.55===node.position.y||1.13===node.position.y)&&node.position.z>0&&node.position.z<3.14&&Math.abs(node.position.x)<=2.66);
  assert.equal(guards.length,(pitEdge.length-1)*4);
  const guardScan=indexStructure(...guards),walls=geo.walls[3];
  for(const sign of [-1,1])for(const z of [.23,.73,1.21,1.66,2.06,2.42,2.73,3.01]){
    const x=sign*pitRadius(z);
    assert.ok(trace(guards,V(x-sign*.25,.87,z),V(sign,0,0),.50).length,'missing pit guard at '+label([x,z]));
    const a=[x+sign*.37,z],b=[x-sign*.47,z];
    const result=resolve(a,[b[0]-a[0],b[1]-a[1]],walls);
    assert.ok(distance(result,b)>.24,'unguarded fall at '+label([x,z]));
  }
  const desks=room.children.filter(n=>n.name==='Duty station');
  assert.equal(desks.length,5);
  const map=floorGrid(3,walls);
  assert.equal(map.leak,false);
  const deck=room.children.filter(n=>n.isMesh&&n.material.name==='Slate deck');
  const fixedInOps=indexStructure(geo.ops);
  for(const desk of desks){
    desk.traverse(part=>{
      if(!part.isMesh)return;
      part.geometry.computeBoundingBox();
      assert.deepEqual(guardScan(part.matrixWorld,part.geometry.boundingBox),[],
        'desk intersects pit guard at '+label([desk.position.x,desk.position.z]));
      if(part.position.y>.14)return;
      const foot=part.localToWorld(V(0,-.5,0));
      const support=trace(deck,foot.clone().addScaledVector(up,.025),down,.070)[0];
      assert.ok(support,'unsupported station foot at '+label([foot.x,foot.z]));
    });
    const clear=[.78,.91,1.06,1.22].some(d=>[-.34,0,.34].some(u=>{
      const p=desk.localToWorld(V(u,0,d)),point=[p.x,p.z];
      if(map.cells[map.index(point)]!==2)return false;
      const bed=opsHeight(point),r=visitorRadius;
      const standing=clearanceBox(p.x-r,p.x+r,bed+.05,bed+2,p.z-r,p.z+r);
      return fixedInOps(geo.ops.matrixWorld,standing).length===0;
    }));
    assert.ok(clear,'no standing approach at '+label([desk.position.x,desk.position.z]));
  }
});
