import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Matrix4,Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {buildPier,pierShoulder} from '../src/quark-pier.js';
import {resolve,visitorRadius,wallList} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const near=(a,b,d=.002)=>assert.ok(Math.abs(a-b)<d,`${a} versus ${b}`);

function model(){
  const root=new Group();
  const ground=wallList();
  const materials=finishes();
  buildPier(root,materials,ground.add);
  root.updateMatrixWorld(true);
  return {root,materials,walls:ground.walls};
}

test('the centered pier follows the traced footing and the unequal return bends',()=>{
  const {root,walls}=model();
  assert.equal(walls.length,8);
  const x=w=>w.x1,z=w=>w.z1;
  near(Math.min(...walls.map(x)),-.432);
  near(Math.max(...walls.map(x)),.511);
  near(Math.min(...walls.map(z)),-.655);
  near(Math.max(...walls.map(z)),.565);
  for(const [i,{x2,z2,r}] of walls.entries()){
    const next=walls[(i+1)%walls.length];
    assert.deepEqual([x2,z2],[next.x1,next.z1]);
    assert.ok(r>0&&r<.06);
  }
  const bounds=new Box3().setFromObject(root);
  near(bounds.min.y,0);
  near(bounds.max.y,3.38);
  for(const [side,expected] of [[-1,-1.591],[1,.884]]){
    const [x,z]=pierShoulder(side);
    near(x,expected);
    near(z,.104);
    assert.ok(indexStructure(root)(new Matrix4(),clearanceBox(x-.01,x+.01,2.70,3.39,z-.23,z+.23)).length);
  }
});

test('the silhouette seals the pier body at eye level and aligns with its collider',()=>{
  const {root,walls}=model();
  for(const {x1,z1,x2,z2,r} of walls){
    const rayDir=new Vector3(z1-z2,0,x2-x1).normalize();
    const at=new Vector3((x1+x2)/2,1.64,(z1+z2)/2);
    const ray=new Raycaster(at.clone().addScaledVector(rayDir,-1),rayDir,0,1.18);
    const hit=ray.intersectObject(root,true)[0];
    assert.ok(hit,'a pier facet has no solid face');
    assert.ok(Math.abs(hit.distance-1)<r,'facet outside ground tolerance');
  }
  const sign=root.getObjectByName("QUARK'S");
  assert.ok(sign);
  assert.ok(new Box3().setFromObject(sign).min.y>2.75);
  assert.ok(sign.children.some(mesh=>mesh.geometry.type==='TextGeometry'));
});

test('each entrance clears the standing visitor and sightline, and the middle stays solid',()=>{
  const {root,walls}=model();
  const structure=indexStructure(root),pose=new Matrix4();
  for(const side of [-1,1]){
    const route=[[side*1.55,1.8],[side*1.60,-.42],[side*2.6,-1.55],[0,-3]];
    for(let i=1;i<route.length;i++){
      const [x,z]=route[i-1],[u,v]=route[i],r=visitorRadius;
      const [s,t]=resolve([x,z],[u-x,v-z],walls);
      near(s,u);
      near(t,v);
      assert.deepEqual(structure(pose,clearanceBox(Math.min(x,u)-r,Math.max(x,u)+r,.03,2.05,
        Math.min(z,v)-r,Math.max(z,v)+r)),[]);
    }
    const ray=new Raycaster(new Vector3(side*1.18,1.64,1.8),new Vector3(0,0,-1),0,4);
    assert.equal(ray.intersectObject(root,true).length,0);
  }
  const [x,z]=resolve([.04,1.8],[0,-3.8],walls);
  near(x,.04,.02);
  assert.ok(z>.81,'centerline walk passed the pier');
});
