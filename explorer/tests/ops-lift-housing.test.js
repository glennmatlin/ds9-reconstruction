import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {finishes} from '../src/interior-finishes.js';
import {slidePair} from '../src/lift-doors.js';
import {opsSill} from '../src/ops-fit.js';
import {ops} from '../src/ops-layout.js';
import {buildOpsRoom} from '../src/ops.js';
import {frame,journey} from '../src/transport.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const V=(x,y,z)=>new Vector3(x,y,z);
const near=(actual,target,tolerance)=>assert.ok(Math.abs(actual-target)<=tolerance,actual+' vs '+target);
const walls=[];
const {room}=buildOpsRoom(finishes(),(...edge)=>walls.push(edge));
const housings=['West','East'].map(side=>room.getObjectByName(side+' Ops lift housing'));
room.updateWorldMatrix(true,true);

function hit(mesh,p,d,far){
  return new Raycaster(V(...p),V(...d),0,far).intersectObject(mesh)[0];
}

test('the fitted D-shaped backs and cheeks follow the two housing envelopes',()=>{
  const rear=7.24563519706691;
  for(const [i,housing] of housings.entries()){
    const side=i?1:-1,liner=housing.getObjectByName('Curved shaft liner');
    const outer=hit(liner,[side*8,2,ops.liftZ],[-side,0,0],1.25).point.x;
    near(Math.abs(outer),rear,.09);
    for(const [direction,expectedZ] of [[-1,-2.4793802677243435],[1,1.0612563212692119]]){
      const p=hit(liner,[side*5.95,2,ops.liftZ+direction*2.1],[0,0,-direction],.8).point;
      near(p.z,expectedZ,.13);
    }
    const shoulder=hit(liner,[side*8,2,ops.liftZ+1.56],[-side,0,0],1.25).point.x;
    assert.ok(Math.abs(shoulder)<Math.abs(outer)-.09);
    assert.ok(walls.some(([a,z,b])=>side*a>7.1&&side*b>7.1&&Math.abs(z-ops.liftZ)<.42));
  }
});

test('both curved backs leave the full rectangular shaft clear through the footing',()=>{
  for(const [i,housing] of housings.entries()){
    const side=i?1:-1,scan=indexStructure(housing);
    const [a,b]=[side*5.138,side*(opsSill+2.169+.02)].sort((u,v)=>u-v);
    const path=clearanceBox(a,b,ops.wing-.22,ops.wing+2.90,ops.liftZ-1.265,ops.liftZ+1.265);
    assert.deepEqual(scan(new Matrix4(),path),[]);
  }
});

test('the roof joins the existing ceiling above an open shaft and retained sill',()=>{
  for(const [i,housing] of housings.entries()){
    const side=i?1:-1,scan=indexStructure(housing);
    const footing=housing.getObjectByName('Open shaft footing');
    assert.equal(hit(footing,[side*6.08,1,ops.liftZ],[0,-1,0],1.5),undefined);
    const bed=hit(footing,[side*7.22,1,ops.liftZ],[0,-1,0],.5);
    near(bed.point.y,ops.wing,.005);
    const roof=hit(housing,[side*6.08,4.6,ops.liftZ],[0,1,0],1.1);
    assert.equal(roof.object.name,'Housing roof');
    near(roof.point.y,5.48,.005);
    const [left,right]=[side*3.6,side*4.89].sort((a,b)=>a-b);
    assert.deepEqual(scan(new Matrix4(),clearanceBox(left,right,.7,3.4,-3.4,1.6)),[]);
  }
});

function vertices(part,inverse){
  const points=[];
  part.updateWorldMatrix(true,true);
  part.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const toFrame=inverse.clone().multiply(mesh.matrixWorld),p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++)points.push(new Vector3().fromBufferAttribute(p,i).applyMatrix4(toFrame));
  });
  return points;
}

function footprint(points){
  const sorted=points.sort((a,b)=>a.x-b.x||a.z-b.z);
  const turn=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  const chain=order=>{
    const result=[];
    for(const p of order){
      while(result.length>=2&&turn(result.at(-2),result.at(-1),p)<=0)result.pop();
      result.push(p);
    }
    return result.slice(0,-1);
  };
  return [...chain(sorted),...chain(sorted.toReversed())];
}

function pointToEdge(p,a,b){
  const x=b.x-a.x,z=b.z-a.z;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)));
  return Math.hypot(p.x-a.x-t*x,p.z-a.z-t*z);
}

function minGap(moving,liner,roomBasis){
  const movingPlan=footprint(moving),wallPoints=vertices(liner,roomBasis.clone().invert());
  let min=Infinity;
  // The extruded liner has non-indexed triangles. Their edges include
  // the inner wall outline and its intersections with the horizontal caps.
  for(let i=0;i<wallPoints.length;i+=3){
    for(let j=0;j<3;j++){
      const a=wallPoints[i+j],b=wallPoints[i+(j+1)%3];
      for(const [k,p] of movingPlan.entries()){
        min=Math.min(min,pointToEdge(p,a,b),pointToEdge(a,p,movingPlan[(k+1)%movingPlan.length]));
      }
    }
  }
  return min;
}

test('both fixed liners leave mounting clearance for the full moving car and parked blades',t=>{
  const geo=interior();
  geo.root.updateWorldMatrix(true,true);
  for(const [i,{cab,shutters,doors}] of geo.lifts.entries()){
    const {start,end}=journey(0,3,false,i).legs.at(-1);
    const {x,y,z,angle}=end;
    cab.position.set(x,y,z);
    cab.rotation.y=angle;
    cab.updateWorldMatrix(true,true);
    const scan=indexStructure(housings[i]),liner=housings[i].getObjectByName('Curved shaft liner');
    const pose=new Matrix4().makeRotationY(angle).setPosition(x,ops.wing,z+frame.radius);
    const toCab=cab.matrixWorld.clone().invert();
    let gap=Infinity;
    const closed=vertices(cab,toCab),sweep=new Box3().setFromPoints(closed);
    sweep.min.y-=end.y-start.y;
    assert.deepEqual(scan(pose,sweep),[]);
    gap=Math.min(gap,minGap(closed,liner,pose));
    for(const pair of [shutters,doors[3]]){
      for(const leaf of pair){
        const travel=vertices(leaf,toCab);
        slidePair(pair,1);
        travel.push(...vertices(leaf,toCab));
        slidePair(pair,0);
        assert.deepEqual(scan(pose,new Box3().setFromPoints(travel)),[]);
        gap=Math.min(gap,minGap(travel,liner,pose));
      }
    }
    assert.ok(gap>=.09,'lift '+i+' mounting gap '+gap);
    t.diagnostic('Lift '+i+' minimum measured mounting gap '+gap.toFixed(3)+' m');
  }
});
