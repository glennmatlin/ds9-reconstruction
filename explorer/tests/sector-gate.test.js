import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Matrix4,Raycaster,Vector3} from 'three';
import {clearanceBox,indexStructure} from './clear-volumes.js';
import {interior} from '../src/interior.js';
import {rad} from '../src/parts.js';
import {mallPoint,portals,school,streetPath} from '../src/promenade-plan.js';
import {locate} from '../src/ring-layout.js';
import {sectorGateSize} from '../src/sector-gate.js';
import {resolve,wallIndex} from '../src/walk.js';

const geo=interior(),root=geo.root;
const doors=geo.roomDoors.filter(door=>door.name?.startsWith('Sector gate '));
const fixed=root.getObjectByName('Promenade sector gates');
const moving=root.getObjectByName('Rolling Promenade sector gates');
const {diameter,center,dx,dy}=sectorGateSize;
const travel=Math.hypot(dx,dy),ray=new Raycaster();
const plans=portals.map((bearing,i)=>{
  const [x,z]=mallPoint(bearing),angle=-Math.PI/2-bearing*rad;
  return {bearing,pose:{x,z,angle},name:'Sector gate '+(1+i)+' rolling carrier'};
});
const vector=(...p)=>new Vector3(...p);
function cast(frame,x,y,z){
  const origin=vector(x,y,z).applyMatrix4(frame);
  const direction=vector(0,0,-Math.sign(z)).transformDirection(frame);
  ray.set(origin,direction);ray.far=1.56;
  return ray.intersectObject(root,true);
}
function basis({x,z,angle}){
  return root.matrixWorld.clone().multiply(new Matrix4().makeRotationY(angle).setPosition(x,0,z));
}

test('each sector wheel rolls from a complete barrier to a clear walking aperture',()=>{
  assert.equal(doors.length,3);
  assert.deepEqual(doors.map(door=>door.level),[0,0,0]);
  for(const {pose,name,bearing} of plans){
    const door=doors.find(d=>d.name===name),carrier=moving.getObjectByName(name);
    const leaf=carrier.children[0],seal=carrier.children[1],frame=basis(pose);
    assert.ok(door.near(locate(pose,0,1.8))&&door.near(locate(pose,0,-1.8)));
    assert.ok(!door.near(locate(pose,0,2.4)));
    door.move(0);
    root.updateMatrixWorld(true);
    const closed=new Box3().setFromObject(leaf,true),toLocal=frame.clone().invert();
    let min=Infinity,max=-Infinity;
    for(const child of leaf.children){
      const p=child.geometry.attributes.position,matrix=toLocal.clone().multiply(child.matrixWorld);
      for(let i=0;i<p.count;i++){
        const y=new Vector3().fromBufferAttribute(p,i).applyMatrix4(matrix).y;
        min=Math.min(y,min);max=Math.max(y,max);
      }
    }
    assert.ok(!closed.isEmpty()&&Math.abs(max-min-diameter)<.002);
    for(const x of [-.29,0,.29])for(const y of [.026,.69,1.65,2.05]){
      assert.ok(cast(frame,x,y, .72).some(h=>h.object.parent===leaf),'Closed seal at '+[bearing,x,y]);
    }
    const p=locate(pose,0,-.72),end=locate(pose,0,.72),step=end.map((a,i)=>a-p[i]);
    const blocked=resolve(p,step,[door.gap]);
    assert.ok(Math.hypot(blocked[0]-p[0],blocked[1]-p[1])<.50);
    for(let i=0;i<=10;i++){
      const f=i/10;
      door.move(f);
      assert.ok(Math.abs(leaf.position.x-dx*f)<1e-8&&Math.abs(leaf.position.y-center-dy*f)<1e-8);
      assert.ok(Math.abs(leaf.rotation.z*diameter*.5-travel*f)<1e-8);
    }
    assert.ok(Math.abs(seal.position.y+.011)<.00001);
    root.updateMatrixWorld(true);
    for(const x of [-.24,0,.24])for(const y of [.025,.69,1.65,2.05]){
      assert.deepEqual(cast(frame,x,y,.72),[],'Standing envelope at '+[bearing,x,y]);
      assert.deepEqual(cast(frame,x,y,-.72),[],'Reverse standing envelope at '+[bearing,x,y]);
    }
  }
});

test('recesses keep the wheels off the real floor and the neighboring shops stay clear',()=>{
  root.updateMatrixWorld(true);
  const check=indexStructure(root);
  for(const {pose,name,bearing} of plans){
    const frame=basis(pose);
    const sweep=clearanceBox(dx-diameter/2-.003,diameter/2+.003,.019,center+dy+diameter/2+.006,-.228,.228);
    assert.deepEqual(check(frame,sweep,[fixed,moving]),[],'Neighboring structure at '+bearing+'°');
    const well=clearanceBox(-.625,.625,-.16,-.002,-.152,.152);
    assert.deepEqual(check(frame,well,[fixed,moving]),[],'Street deck intersects track at '+bearing+'°');
    const door=doors.find(d=>d.name===name),carrier=moving.getObjectByName(name);
    const leaf=carrier.children[0],seal=carrier.children[1];
    for(let i=0;i<=10;i++){
      const f=i/10;
      door.move(f);
      carrier.updateWorldMatrix(true,true);
      const toLocal=frame.clone().invert();
      for(const mesh of leaf.children){
        const p=mesh.geometry.attributes.position,matrix=toLocal.clone().multiply(mesh.matrixWorld);
        const {count}=p;
        for(let j=0;j<count;j++){
          const v=new Vector3().fromBufferAttribute(p,j).applyMatrix4(matrix);
          if(v.y<=.0001){
            assert.ok(Math.abs(v.x)<.627&&Math.abs(v.z)<.156,'Wheel misses track recess at '+f);
            assert.ok(v.y>seal.position.y+.013,'Wheel intersects raised tread at '+f);
          }
        }
      }
    }
  }
  assert.ok(school.lo>portals[0]+1.35);
  const near=wallIndex(geo.walls[0]);
  for(const bearing of portals){
    const path=[mallPoint(bearing-1.3),...streetPath(bearing-1.3,bearing+1.3,1.34)];
    for(const [i,p] of path.slice(0,-1).entries()){
      const end=path[i+1],motion=end.map((x,k)=>x-p[k]);
      const q=resolve(p,motion,near(p,motion));
      assert.ok(Math.hypot(q[0]-end[0],q[1]-end[1])<.008,'Street lane blocked at '+bearing+'°');
    }
  }
});
