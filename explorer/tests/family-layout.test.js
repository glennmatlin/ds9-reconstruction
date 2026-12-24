import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Matrix4,Raycaster,Vector3} from 'three';
import {family,familyPanes,familyViews,familyWalk} from '../src/family-plan.js';
import {familyFront,familyRear} from '../src/family-bays.js';
import {bayEdges,frontHalf} from '../src/five-bay.js';
import {familyQuarters} from '../src/family-quarters.js';
import {finishes} from '../src/interior-finishes.js';
import {locate,relative} from '../src/ring-layout.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const walls=wallList(),root=new Group();
const door=familyQuarters(root,finishes(),(a,b,c,d,r)=>
  walls.add(...relative(family,[a,b]),...relative(family,[c,d]),r));
door.move(1);
root.children[0].position.set(0,0,0);
root.children[0].rotation.y=0;
root.updateMatrixWorld(true);
const area=indexStructure(root),pose=new Matrix4();
const ray=new Raycaster();
const down=new Vector3(0,-1,0);

test('family route walks under 76 m and clears furniture, headroom and the open entrance',()=>{
  assert.deepEqual(familyWalk[0],[0,-2.40]);
  assert.deepEqual(familyWalk.at(-1),familyWalk[0]);
  assert.deepEqual(familyViews.map(v=>v.name),[
    'Family quarters','Window aisle','Window bedroom','Private bedroom',
    'Family galley','Dining alcove','Study nook','Family washroom'
  ]);
  assert.ok(familyWalk.slice(1).reduce((sum,[x,z],i)=>
    sum+Math.hypot(x-familyWalk[i][0],z-familyWalk[i][1]),0)<76);
  const radius=visitorRadius;
  assert.ok(familyWalk.some(([x,d])=>x>5.50&&d>1.3&&d<2.4));
  assert.ok(familyWalk.some(([x,d])=>x<-5.50&&d>1.3&&d<2.4));
  assert.ok(familyWalk.some(([x,d])=>x>6&&d>12)&&familyWalk.some(([x,d])=>x<-6&&d>12));
  for(const view of familyViews){
    assert.ok(familyWalk.includes(view.point));
    const [x,z]=view.point,[u,d]=view.target;
    const distance=Math.hypot(u-x,d-z);
    ray.set(new Vector3(x,1.64,z),new Vector3((u-x)/distance,Math.tan(view.pitch),(d-z)/distance).normalize());
    ray.near=.005;ray.far=distance;
    const hit=ray.intersectObject(root)[0];
    assert.ok(!hit||hit.distance>.80,view.name+' camera faces '+hit?.object.material.name);
  }
  for(const route of [familyWalk,familyWalk.toReversed()]){
    for(const [i,[u,v]] of route.slice(1).entries()){
      const [x,z]=route[i],n=Math.ceil(Math.hypot(u-x,v-z)/.10);
      for(let j=0;j<n;j++){
        const a=x+(u-x)*j/n,b=z+(v-z)*j/n,c=x+(u-x)*(j+1)/n,d=z+(v-z)*(j+1)/n;
        const resolved=resolve([a,b],[c-a,d-b],walls.walls);
        assert.ok(Math.hypot(resolved[0]-c,resolved[1]-d)<.001,'collider on leg '+i+' near '+[c,d]);
        const volume=clearanceBox(Math.min(a,c)-radius,Math.max(a,c)+radius,.017,2.06,
          Math.min(b,d)-radius,Math.max(b,d)+radius);
        const hit=area(pose,volume,[],1)[0];
        assert.ok(!hit,'mesh on leg '+i+' near '+[c,d]+' '+JSON.stringify(hit));
        if(d>.02){
          ray.set(new Vector3(c,.13,d),down);
          ray.near=.001;ray.far=.18;
          const floor=ray.intersectObject(root)[0];
          assert.ok(floor&&Math.abs(floor.point.y)<.017,'floor near '+[c,d]);
        }
      }
    }
  }
});

test('the shared 4.24 m staged band has distinct end rooms and five unobstructed pressure reveals',()=>{
  assert.ok(Math.abs(familyFront(0)-familyRear(0)-4.24)<.001);
  assert.ok(familyFront(frontHalf)<familyFront(0)-.60);
  assert.equal(familyPanes.length,5);
  for(const s of [-1,1]){
    const outward=new Vector3(s,0,0);
    ray.near=.001;
    ray.far=1.2;
    for(const z of [9.91,10.78,13.12]){
      ray.set(new Vector3(s*(bayEdges[1]*-1-.39),1.64,z),outward);
      assert.ok(ray.intersectObject(root)[0]?.distance<.39,'bedroom partition at '+[s,z]);
    }
    for(const z of [11.19,11.95,12.66]){
      ray.set(new Vector3(s*4.43,2.13,z),outward);
      ray.far=.83;
      assert.equal(ray.intersectObject(root).length,0,'bedroom doorway at '+[s,z]);
    }
  }
  for(const pane of familyPanes){
    const dir=new Vector3(Math.sin(pane.angle-family.angle),0,Math.cos(pane.angle-family.angle));
    for(const u of [-.82,0,.82]){
      const [x,z]=relative(family,locate(pane,u,-3.23));
      for(const y of [.90,1.64,2.37]){
        ray.set(new Vector3(x,y,z),dir);
        ray.near=.001;ray.far=3.37;
        assert.equal(ray.intersectObject(root).length,0,'window obstruction at '+[x,y,z]);
      }
    }
  }
});
