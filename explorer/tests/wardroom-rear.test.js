import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {wardroomRear} from '../src/wardroom-doors.js';
import {wardPassage} from '../src/wardroom-passage.js';
import {doorAxis,inner,mid,rear,rearHalf} from '../src/wardroom-plan.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

function model(){
  const root=new Group(),partition=new Group(),hall=new Group(),ground=wallList(),doors=[];
  const m=finishes(),leaves=wardroomRear(partition,m,ground.add,doors);
  wardPassage(hall,m,ground.add);
  root.add(partition,hall,leaves);
  root.updateWorldMatrix(true,true);
  return {root,partition,hall,leaves,doors,walls:ground.walls};
}

test('the straight lift passage meets both cross-hall slabs across the full threshold',()=>{
  const {hall}=model(),down=new Vector3(0,-1,0);
  const lip=inner(1.42);
  for(let i=-13;i<=13;i++)for(const dz of [-.002,.002,.006,.010,.014,.018,.023]){
    const ray=new Raycaster(new Vector3(i/10,4,lip+dz),down,0,4.1);
    const hits=ray.intersectObject(hall).map(hit=>hit.point.y);
    for(const y of [0,3.912])assert.ok(hits.some(h=>Math.abs(h-y)<.0001),
      `Slab at ${y} missing across X ${i/10}, Z ${lip+dz}`);
  }
});

test('rear-wall details fit the Stage 4 curve and both doorway axes',()=>{
  const {partition,hall,doors}=model();
  const point=new Vector3();
  partition.traverse(mesh=>{
    if(!mesh.isMesh)return;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      point.fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld);
      assert.ok(point.z-rear(point.x)<=.21,`wall detail exceeds .21 m at ${point.toArray()}`);
      assert.ok(Math.abs(point.x)<=rearHalf+.003);
    }
  });
  assert.equal(partition.children.filter(m=>m.name==='Wardroom blue grille monitor').length,3);
  assert.equal(doors.length,2);
  for(const [i,{gap,near}] of doors.entries()){
    const sign=2*i-1,axis=(gap.x1+gap.x2)/2;
    assert.ok(Math.abs(axis-sign*doorAxis)<1e-9);
    assert.ok(Math.abs(gap.x2-gap.x1-1.86)<1e-9);
    assert.ok(near([axis,mid(axis)]));
    assert.ok(!near([-axis,mid(-axis)]));
  }
  assert.ok(Math.abs(rear(0)-inner(0)-2.10)<1e-9);
  const bounds=new Box3().setFromObject(hall);
  assert.ok(bounds.min.x<=-10.68&&bounds.max.x>=10.68);
});

test('each sliding leaf has a continuous pocket and closes its own opening',()=>{
  const {root,partition,doors,leaves}=model();
  const structure=indexStructure(partition);
  for(const [i,door] of doors.entries()){
    const x=(2*i-1)*doorAxis;
    for(let n=0;n<=12;n++){
      const t=n/12;
      door.move(t);
      leaves.updateWorldMatrix(true,true);
      for(const leaf of leaves.children[i].children){
        const swept=clearanceBox(-.471,.471,.002,2.428,-.100,.100);
        assert.deepEqual(structure(leaf.matrixWorld,swept),[],`leaf clash at ${x}, t=${t}`);
      }
      if(n!==0&&n!==12)continue;
      for(const side of [-1,1]){
        const ray=new Raycaster(new Vector3(x,1.64,rear(x)-side*.8),new Vector3(0,0,side),0,1.6);
        assert.equal(ray.intersectObject(root,true).length===0,n===12);
      }
    }
  }
});

test('both approaches clear the standing visitor in the narrower cross hall',()=>{
  const {root,doors,walls}=model();
  const r=visitorRadius,pose=new Matrix4();
  for(const [i,door] of doors.entries()){
    const x=(2*i-1)*doorAxis;
    door.move(1);
    doors[1-i].move(0);
    const structure=indexStructure(root);
    const route=[[0,inner(0)-.65],[0,mid(0)],[x,mid(x)],[x,rear(x)+.71]];
    for(let j=1;j<route.length;j++){
      const [a,b]=route[j-1],[u,v]=route[j];
      const [p,q]=resolve([a,b],[u-a,v-b],[...walls,doors[1-i].gap]);
      assert.ok(Math.hypot(p-u,q-v)<.002);
      const steps=Math.ceil(Math.hypot(u-a,v-b)/.10);
      for(let n=0;n<=steps;n++){
        const px=a+(u-a)*n/steps,pz=b+(v-b)*n/steps;
        const body=clearanceBox(px-r,px+r,.012,2.05,pz-r,pz+r);
        assert.deepEqual(structure(pose,body),[],`clearance at ${px}, ${pz}`);
      }
    }
  }
});
