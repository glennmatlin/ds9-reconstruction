import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {consoles} from '../src/consoles.js';
import {finishes} from '../src/interior-finishes.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const root=new Group(),ground=wallList();
consoles(root,finishes(),ground.add);
root.updateMatrixWorld(true);
const table=root.getObjectByName('Ops briefing table');
const forward=root.getObjectByName('Forward recessed console');
const screen=root.getObjectByName('Ops main viewscreen');
const close=(value,target,tolerance=.005)=>
  assert.ok(Math.abs(value-target)<tolerance,`${value} versus ${target}`);

test('the traced table and forward console fit the plan datum and wall face',()=>{
  const bounds=new Box3().setFromObject(table,true);
  close(bounds.min.x,-.779);
  close(bounds.max.x,.817);
  close(bounds.min.z,-1.337);
  close(bounds.max.z,.949);
  close(table.position.z,-.103);
  const ctr=new Box3().setFromObject(forward,true);
  close(ctr.min.z,-4.830);
  close(ctr.max.z,-2.560);
  assert.ok(ctr.min.x>=-2.15&&ctr.max.x<=2.15);
  const bezel=new Box3().setFromObject(screen,true);
  close(bezel.min.z,-4.777);
  close(bezel.getSize(new Vector3()).x,3.96);
  const ray=new Raycaster(new Vector3(0,2.35,2.14),new Vector3(0,0,-1));
  const hit=ray.intersectObject(root,true)[0];
  assert.equal(hit?.object.parent,screen);
  assert.ok(hit.point.z>-4.78&&hit.point.z<-4.56);
});

test('the visitor clears the table on both walking routes and at the forward approach',()=>{
  const structure=indexStructure(root),pose=new Matrix4(),r=visitorRadius;
  for(const side of [-1,1]){
    const route=[[0,-2],[side*2.08,-.87],[side*1.48,.62],[side*1.17,1.7],[0,2.14]];
    for(let i=1;i<route.length;i++){
      const [x,z]=route[i-1],[u,v]=route[i];
      const steps=Math.ceil(Math.hypot(x-u,z-v)/.10);
      const [a,b]=resolve([x,z],[u-x,v-z],ground.walls);
      close(a,u);
      close(b,v);
      for(let j=0;j<=steps;j++){
        const t=j/steps,px=x+(u-x)*t,pz=z+(v-z)*t;
        assert.deepEqual(structure(pose,clearanceBox(px-r,px+r,.025,2.05,pz-r,pz+r)),[]);
      }
    }
  }
  const blocked=resolve([0,2.14],[0,-2.5],ground.walls);
  assert.ok(blocked[1]>1.17,'the walker must stop at the table');
});
