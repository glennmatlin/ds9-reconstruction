import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Raycaster,Vector3} from 'three';
import {finishes} from '../src/interior-finishes.js';
import {buildLifeboat} from '../src/lifeboat.js';
import {resolve,wallList} from '../src/walk.js';

const m=finishes(),{mesh,edges}=buildLifeboat(m),walls=wallList();
for(const edge of edges)walls.add(...edge);
mesh.updateMatrixWorld(true);
const point=(x,y,z)=>new Vector3(x,y,z);
const ray=(start,dir,far=Infinity)=>new Raycaster(point(...start),point(...dir),0,far).intersectObject(mesh);
const approx=(got,expected,tolerance=.001)=>assert.ok(Math.abs(got-expected)<=tolerance,got+' vs '+expected);

test('the batched pressure hull fits the manual envelope',()=>{
  const {min,max}=new Box3().setFromObject(mesh,true);
  approx(min.x,-1.87);approx(max.x,1.87);
  approx(min.z,-1.87);approx(max.z,1.87);
  approx(min.y,-2.05);approx(max.y,2.64);
  assert.ok(mesh.children.length<=16);
  assert.ok(mesh.children.reduce((sum,c)=>sum+c.geometry.index.count/3,0)<3800);
  const belt=ray([0,-.205,2],[0,0,-1],.7)[0];
  const brow=ray([0,2.47,2],[0,0,-1],1.0)[0];
  assert.ok(belt?.point.z-brow?.point.z>.50,'upper cabin visibly tapers');
  const lower=ray([0,-1.41,2],[0,0,-1],.7)[0];
  const foot=ray([0,-1.98,2],[0,0,-1],1.0)[0];
  assert.ok(lower?.point.z-foot?.point.z>.30,'lower equipment narrows toward its foot');
  assert.ok(ray([0,2.72,0],[0,-1,0],.4)[0].point.y<2.58,'recessed roof well');
});

test('the level +X sill, center aisle and six individual seats are physically clear and fitted',()=>{
  for(const y of [.06,.45,1.10,1.65,2.12])for(const z of [-.569,-.36,0,.36,.569]){
    assert.equal(ray([1.93,y,z],[-1,0,0],2.43).length,0,'entry ray at '+[y,z]);
  }
  for(let i=0;i<=24;i++){
    const x=-.50+(1.869+.50)*i/24;
    for(const z of [-.24,0,.24]){
      const floor=ray([x,.20,z],[0,-1,0],.30)[0];
      assert.ok(floor,'floor at '+[x,z]);
      approx(floor.point.y,0,.012);
      assert.equal(ray([x,.02,z],[0,1,0],2.03).length,0,'headroom at '+[x,z]);
    }
  }
  for(const z of [-.24,0,.24]){
    const [out,inside]=[[1.95,z],[-.50,z]];
    for(const [start,end] of [[out,inside],[inside,out]]){
      const result=resolve(start,[end[0]-start[0],0],walls.walls);
      approx(result[0],end[0]);approx(result[1],end[1]);
    }
  }
  for(const side of [-1,1])for(const x of [-.954,-.180,.594]){
    const cushion=ray([x,.85,side*1.051],[0,-1,0],.52)[0];
    assert.equal(cushion?.object.material,m.rust,'seat cushion at '+[x,side]);
    assert.ok(cushion.point.y>.47&&cushion.point.y<.57);
    const z=.785*side,project=resolve([x,.02*side],[0,z-.02*side],walls.walls);
    assert.ok(Math.abs(project[1])<.66,'seat boundary stops the walker at '+[x,side]);
  }
});

test('each side and the rear have visible glazing in an actual pressure shell aperture',()=>{
  for(const [outer,dir] of [
    [[0,1.70,1.87],[0,0,-1]],[[0,1.70,-1.87],[0,0,1]],
    [[-1.87,1.70,0],[1,0,0]],
  ]){
    const [glass]=ray(outer,dir,1.3);
    assert.ok(glass?.object.material.transparent,'view through shell at '+outer);
    const inboard=point(...outer).addScaledVector(point(...dir),1.15).toArray();
    const [reverse]=ray(inboard,dir.map(n=>-n),1.15);
    assert.equal(reverse?.object.material,glass.object.material);
    const lower=ray([outer[0],1.21,outer[2]],dir,1.3)[0];
    assert.ok(lower&&!lower.object.material.transparent,'solid sill under window');
  }
});
