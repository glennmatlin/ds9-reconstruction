import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {diningRoom} from '../src/public-rooms.js';
import {replimatBank,replimatRoutes,replimatTables} from '../src/replimat-plan.js';
import {furnishReplimat} from '../src/replimat.js';
import {cafe,inRoom} from '../src/stage.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const m=finishes(),furniture=new Group(),polygons=wallList();
furnishReplimat(furniture,m,()=>{});
furniture.updateMatrixWorld(true,true);
const room=diningRoom(m,polygons.add),identity=new Matrix4();
room.updateMatrixWorld(true,true);
const distance=([x,z],[u,v])=>Math.hypot(x-u,z-v);
const format=p=>p.map(x=>x.toFixed(3)).join(',');
const near=(got,want,tol=.004)=>assert.ok(Math.abs(got-want)<tol,got+' vs '+want);
const eye=(x,y,z)=>new Vector3(x,y,z);

function wallMargin([x,z]){
  let min=Infinity;
  for(const [i,[a,b]] of cafe.entries()){
    const [u,v]=cafe[(i+1)%cafe.length],dx=u-a,dz=v-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    min=Math.min(min,Math.hypot(x-a-dx*t,z-b-dz*t));
  }
  return min;
}

test('the round tables and fitted seats occupy the four table anchors inside the real shell',()=>{
  const anchors=[[16.26063734439834,-7.747440462427747],[12.804269986168741,-9.54452716763006],[11.979455048409406,-8.34646936416185],[13.236315905947441,-7.348087861271678]];
  for(const [i,p] of anchors.entries()){
    const {name}=replimatTables[i],table=furniture.getObjectByName(name);
    assert.ok(table);
    const [x,z]=p;
    near(table.position.x,x);near(table.position.z,z);
    const top=table.children.filter(child=>child.isMesh&&child.position.y>.70);
    const tableBox=new Box3();
    for(const part of top)tableBox.union(new Box3().setFromObject(part,true));
    const diameter=tableBox.max.x-tableBox.min.x;
    assert.ok(i===0?diameter>1.70&&diameter<1.76:diameter>.90&&diameter<.97);
    const chairs=table.children.filter(child=>child.name==='Replimat dining chair');
    assert.equal(chairs.length,i===0?3:1);
    for(const chair of chairs){
      const toward=eye(0,0,0).sub(chair.position).normalize();
      const front=eye(0,0,-1).applyQuaternion(chair.quaternion);
      assert.ok(toward.dot(front)>.999);
      near(new Box3().setFromObject(chair,true).min.y,0,.01);
    }
  }

  const p=new Vector3();
  furniture.traverse(part=>{
    if(!part.isMesh)return;
    const xyz=part.geometry.attributes.position;
    for(let i=0;i<xyz.count;i++){
      p.fromBufferAttribute(xyz,i).applyMatrix4(part.matrixWorld);
      const xy=[p.x,p.z];
      assert.ok(inRoom(xy,cafe)&&wallMargin(xy)>.13,'furniture hits partition at '+format(xy));
    }
  });
});

test('the short rear bank fits two reachable self-service bays at the measured recess',()=>{
  const unit=furniture.getObjectByName('Replimat self-service bank');
  const [u,z]=replimatBank.point,[expected]=[12.23475491009682,-10.822455491329482];
  near(u,expected);
  assert.ok(z>-10.76&&z< -10.65);
  assert.ok(replimatBank.width>1.29&&replimatBank.width<1.34);
  const bays=unit.children.filter(c=>c.name.startsWith('Replicator bay'));
  assert.equal(bays.length,2);
  for(const [i,bay] of bays.entries()){
    const nozzle=bay.localToWorld(eye(0,1.55,.15));
    const [x,z]=i===0?[11.92,-10.02]:[12.28,-10.17];
    const start=eye(x,1.63,z);
    const ray=new Raycaster(start,nozzle.clone().sub(start).normalize(),0,.90);
    const [seen]=ray.intersectObject(unit);
    assert.ok(seen,'no view into '+bay.name);
    const inside=bay.worldToLocal(seen.point.clone());
    assert.ok(Math.abs(inside.x)<.37&&inside.z<.26&&inside.y>1.41,
      'front casing obstructs '+bay.name+' at '+format(inside.toArray()));
  }
});

test('the entrance, all four dining stations and the bank share real floor and standing clearance',()=>{
  const fitted=indexStructure(room),r=visitorRadius;
  const {replicators,dining}=replimatRoutes;
  const routes=[
    [...replicators,[12.28,-10.17]],dining,
    [...replicators.slice(0,4),[11.19,-8.35]],
    [...replicators.slice(0,6),[12.04,-9.60]],
    [...dining.slice(0,5),[13.19,-6.57]],
  ];
  const down=eye(0,-1,0),ray=new Raycaster();
  for(const path of routes)for(let i=1;i<path.length;i++){
    const [a,b]=[path[i-1],path[i]],dx=b[0]-a[0],dz=b[1]-a[1];
    for(const [from,to] of [[a,b],[b,a]]){
      const result=resolve(from,[to[0]-from[0],to[1]-from[1]],polygons.walls);
      assert.ok(distance(result,to)<.005,'blocked approach at '+format(to));
    }
    const steps=Math.ceil(distance(a,b)/.115);
    for(let j=0;j<=steps;j++){
      const x=a[0]+j*dx/steps,z=a[1]+j*dz/steps;
      const contacts=fitted(identity,clearanceBox(x-r,x+r,.055,2.05,z-r,z+r));
      assert.deepEqual(contacts,[],'standing clearance at '+format([x,z]));
      const seam=(i===1&&j===0)?.014/Math.hypot(dx,dz):0;
      ray.set(eye(x+seam*dx,.052,z+seam*dz),down);ray.far=.091;
      const [floor]=ray.intersectObject(room);
      assert.ok(floor&&Math.abs(floor.point.y)<.02,'floor at '+format([x,z]));
    }
  }
});
