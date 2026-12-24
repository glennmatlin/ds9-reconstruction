import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Matrix4} from 'three';
import {bayCenters,bayFront,bayEdges} from '../src/five-bay.js';
import {familyFront,familyRear} from '../src/family-bays.js';
import {familyQuarters} from '../src/family-quarters.js';
import {family} from '../src/family-plan.js';
import {finishes} from '../src/interior-finishes.js';
import {relative} from '../src/ring-layout.js';
import {sharedViews} from '../src/shared-views.js';
import {rear} from '../src/wardroom-plan.js';
import {buildWardroom} from '../src/wardroom.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const close=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
test('both rooms use the same tapered five-bay envelope',()=>{
  for(const x of [...bayEdges,...bayCenters]){
    close(familyFront(x)-familyRear(x),bayFront(x)-rear(x));
  }
});

test('each identical-offset camera has a legal standing volume in both layouts',()=>{
  const m=finishes(),wardWalls=wallList(),houseWalls=wallList();
  const ward=buildWardroom(m,wardWalls.add,[]),root=new Group();
  familyQuarters(root,m,(x,z,u,d,r)=>houseWalls.add(...relative(family,[x,z]),...relative(family,[u,d]),r));
  const apt=root.getObjectByName('Level 13 five-bay family apartment');
  apt.rotation.y=0;apt.position.set(0,0,0);
  const scans=[indexStructure(ward),indexStructure(apt)],matrix=new Matrix4();
  for(const [i,view] of sharedViews.entries()){
    const inHouse=i%2,local=inHouse?relative(family,view.point):view.point;
    const [x,z]=local,r=visitorRadius;
    const [u,v]=resolve(local,[0,0],inHouse?houseWalls.walls:wardWalls.walls);
    close(x,u);close(z,v);
    if(inHouse){
      const [a,b]=sharedViews[i-1].point;
      close(x,a);close(z,b-15.95);
    }
    assert.deepEqual(scans[inHouse](matrix,clearanceBox(x-r,x+r,.019,2.05,z-r,z+r)),[],view.name);
  }
});
