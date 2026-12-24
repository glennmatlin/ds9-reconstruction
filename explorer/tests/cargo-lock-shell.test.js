import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Matrix4,Raycaster,Vector3} from 'three';
import {cargoFour} from '../src/cargo-four.js';
import {place} from '../src/express.js';
import {cargoFourSite} from '../src/freight-plan.js';
import {finishes} from '../src/interior-finishes.js';
import {buildPortGallery} from '../src/port-four-gallery.js';
import {exitHalf,inBay,innerPlane,lockHalf,lockLength,lockPoint,outerPlane} from '../src/port-four-plan.js';
import {ringLevel} from '../src/ring-layout.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

function model(){
  const root=new Group(),m=finishes(),doors=[],ground=wallList();
  buildPortGallery(root,m,ground.add,doors);
  const bay=cargoFour(m,(x,z,u,v,r)=>ground.add(...inBay(x,z),...inBay(u,v),r));
  root.add(place(bay,cargoFourSite.pose));
  root.updateMatrixWorld(true,true);
  return {root,doors,walls:ground.walls};
}

const point=(x,y,z)=>{
  const [u,v]=lockPoint(x,z);
  return new Vector3(u,y,v);
};
function cast(x,y,z,dx,dy,dz,far,objects){
  const start=point(x,y,z);
  const direction=point(x+dx,y+dy,z+dz).sub(start).normalize();
  return new Raycaster(start,direction,.0001,far).intersectObjects(objects)[0];
}

test('both leaves slide into solid pockets and clear their 1.96 m openings',()=>{
  const {root,doors}=model();
  assert.deepEqual(doors.map(d=>d.name),['Cargo exit','Gallery shutter']);
  const gates=doors.map(d=>root.getObjectByName(d.name+' gate'));
  assert.ok(gates.every(Boolean));
  const fixed=root.children.filter(o=>!gates.includes(o));
  const structure=indexStructure(...fixed);
  const swept=clearanceBox(-exitHalf/2+.0002,exitHalf/2-.0002,.001,2.559,-.073,.073);
  for(const [i,{name,pairedWith,move,near,gap,level}] of doors.entries()){
    const plane=i===0?innerPlane:outerPlane;
    assert.ok(root.getObjectByName(name+' arch'));
    assert.equal(pairedWith,doors[1-i].name);
    assert.equal(level,ringLevel);
    assert.ok(Math.abs(Math.hypot(gap.x1-gap.x2,gap.z1-gap.z2)-2*exitHalf)<1e-8);
    assert.ok(near(lockPoint(1.53,plane-1.41)));
    assert.ok(!near(lockPoint(1.55,plane)));
    assert.ok(!near(lockPoint(0,plane+1.43)));
    for(let n=0;n<=20;n++){
      move(n/20);
      gates[i].updateWorldMatrix(true,true);
      for(const leaf of gates[i].children){
        assert.deepEqual(structure(leaf.matrixWorld,swept),[],`${name} clashes at step ${n}`);
      }
      if(n!==0&&n!==20)continue;
      for(const side of [-1,1]){
        for(const x of [-visitorRadius,0,visitorRadius]){
          const hit=cast(x,1.64,plane-side*.52,0,0,side,1.04,[...fixed,gates[i]]);
          assert.equal(!!hit,n===0,`${name} sightline at ${x}, ${side}, step ${n}`);
        }
      }
    }
  }
});

test('the side seals extend across the gallery and bay joins around the leaf pockets',()=>{
  const {root,doors}=model();
  const fixed=root.children.filter(o=>!doors.some(d=>o.name===d.name+' gate'));
  assert.ok(Math.abs(innerPlane-outerPlane-lockLength)<1e-9);
  assert.equal(2*lockHalf,3.05);
  for(const z of [
    outerPlane-.20,outerPlane-.101,outerPlane-.089,outerPlane,
    outerPlane+.096,outerPlane+.118,-1.65,-.10,-.022,-.001,.002,innerPlane,
  ]){
    for(const x of [-1,1]){
      for(const y of [.24,1.64,2.05]){
        const hit=cast(0,y,z,x,0,0,2.18,fixed);
        assert.ok(hit,`side seal opens at ${x}, ${y}, ${z}`);
      }
    }
  }
});

test('the gallery, personnel chamber and bay have a continuous standing route',()=>{
  const {root,doors,walls}=model();
  for(const door of doors)door.move(1);
  const scan=indexStructure(root);
  const frame=new Matrix4().makeRotationY(cargoFourSite.pose.angle).setPosition(point(0,0,0));
  const start=outerPlane-.42,end=innerPlane+.42,r=visitorRadius;
  assert.deepEqual(scan(frame,clearanceBox(-r,r,.025,2.05+r*.10,start-r,end+r)),[]);
  const a=lockPoint(0,start),b=lockPoint(0,end);
  const result=resolve(a,b.map((v,i)=>v-a[i]),walls);
  assert.ok(Math.hypot(result[0]-b[0],result[1]-b[1])<1e-6);
  const samples=Array.from({length:61},(_,i)=>start+(end-start)*i/60);
  // Sample both sides of the shared edge between independently transformed slabs.
  samples.push(-.0001,.0001,-lockLength-.0001,-lockLength+.0001);
  for(const z of samples)for(const x of [-r,0,r]){
    const floor=cast(x,.033,z,0,-1,0,.073,root.children);
    assert.ok(floor&&Math.abs(floor.point.y)<.01,`no level floor at ${x}, ${z}`);
    // Past the inner sill the cargo hold has its own higher roof.
    const roof=cast(x,.031,z,0,1,0,14,root.children);
    assert.ok(roof&&roof.point.y>=2.05,`no standing headroom at ${x}, ${z}`);
  }
});
