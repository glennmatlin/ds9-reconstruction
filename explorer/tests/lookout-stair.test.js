import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {lookoutStair,stairHeight,stairHigh,stairLow,stairRadius,stairRise} from '../src/lookout-stair.js';

const m=Object.fromEntries(['deck','wall','charcoal','bronze','metal','luminous'].map(name=>
  [name,new MeshBasicMaterial({name})]));
const root=new Group(),wall=[];
for(const sign of [-1,1])lookoutStair(root,m,(...edge)=>wall.push(edge),sign);
root.updateMatrixWorld(true);

const runs=[[3.400,7.704],[9.024,13.328],[14.648,18.952],[20.272,24.576]];
const riser=11.88/64,zCenter=54.60;
const near=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<=tolerance,a+' != '+b);
const V=(x,y,z)=>new Vector3(x,y,z);
const ray=new Raycaster();
function cast(x,y,z,dx,dy,dz,far=Infinity){
  ray.set(V(x,y,z),V(dx,dy,dz));
  ray.far=far;
  return ray.intersectObject(root)[0];
}
const end=z=>Math.sqrt(stairRadius**2-z**2);
const chord=z=>end(stairLow)+(z-stairLow)/(stairHigh-stairLow)*(end(stairHigh)-end(stairLow));

test('the walking datum mirrors the rises, holds each landing and stops at 11.88 m',()=>{
  assert.equal(stairLow,53.40);
  assert.equal(stairHigh,55.80);
  assert.equal(stairRadius,61.80);
  assert.equal(stairRise,11.88);
  for(const sign of [-1,1]){
    near(stairHeight(sign*2.40),0);
    near(stairHeight(sign*3.39),0);
    for(const [i,[a,b]] of runs.entries()){
      near(stairHeight(sign*a),i*2.97);
      near(stairHeight(sign*(a+.25*.269)),i*2.97+.25*riser);
      near(stairHeight(sign*(a+b)/2),(i+.5)*2.97);
      near(stairHeight(sign*b),(i+1)*2.97);
      if(i<3)near(stairHeight(sign*(b+.66)),(i+1)*2.97);
    }
    assert.equal(stairHeight(sign*34),11.88);
  }
});

test('the mirrored decks include all 128 treads, risers and clear landings',()=>{
  function deck(x,z,y){
    const floor=cast(x,y+.10,z,0,-1,0,.12);
    assert.equal(floor?.object.material,m.deck);
    near(floor.point.y,y);
    const ceiling=cast(x,y+.10,z,0,1,0,4);
    assert.equal(ceiling?.object.material,m.charcoal);
    assert.ok(ceiling.point.y-y>=2.8);
  }
  for(const sign of [-1,1]){
    deck(sign*2.76,zCenter,0);
    for(const [i,[a,b]] of runs.entries()){
      for(let j=0;j<16;j++){
        const x=a+j*.269,y=(i*16+j+1)*riser;
        deck(sign*(x+.02),zCenter,y);
        deck(sign*(x+.25),zCenter,y);
        const step=cast(sign*(x-.03),y-riser/2,zCenter,sign,0,0,.06);
        assert.equal(step?.object.material,m.deck);
        near(step.point.x,sign*x);
      }
      if(i<3)deck(sign*(b+1.31),zCenter,(i+1)*2.97);
    }
    for(const z of [stairLow+.005,zCenter,stairHigh-.005]){
      deck(sign*(chord(z)-.015),z,stairRise);
      assert.equal(cast(sign*(chord(z)+.015),stairRise+.10,z,0,-1,0,.12),undefined);
    }
    for(const z of [stairLow+.10,stairHigh-.10]){
      const x=chord(z);
      for(const height of [.05,1.64,2.75]){
        assert.equal(cast(sign*(2.40-.2),height,z,sign,0,0,.4),undefined);
        assert.equal(cast(sign*(x-.2),stairRise+height,z,sign,0,0,.4),undefined);
      }
    }
  }
});

test('the physical walls and collisions bound just the two long sides',()=>{
  assert.equal(wall.length,4);
  near(stairHigh-stairLow,2.4);
  for(const [i,[a,z,b,u,r]] of wall.entries()){
    const sign=i<2?-1:1,side=i%2===0?-1:1,inside=side<0?stairLow:stairHigh;
    near(a,sign*2.40);
    near(b,sign*chord(z));
    near(z,u);
    near(z-side*r,inside);
    assert.ok(r>0);
    for(const x of [2.60,7,13,21,25.5]){
      const hit=cast(sign*x,stairHeight(x)+1.64,zCenter,0,0,side,1.26);
      assert.equal(hit?.object.material,m.wall);
      near(hit.point.z,inside);
    }
  }
  const bounds=new Box3().setFromObject(root);
  near(bounds.max.y,15.04);
  assert.ok(54.10+bounds.max.y<69.32);
  let triangles=0;
  root.traverse(part=>{
    if(!part.isMesh)return;
    triangles+=part.geometry.index.count/3;
    assert.equal(part.geometry.attributes.normal.count,part.geometry.attributes.position.count);
  });
  assert.ok(triangles<4000,triangles+' triangles');
  assert.equal(root.children.length,2);
  for(const stair of root.children)assert.equal(stair.children.length,6);
});
