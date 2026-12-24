import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {buildHabitat} from '../src/habitat.js';
import {courts,liftAngles,panes} from '../src/housing-plan.js';
import {landings} from '../src/hangar-layout.js';
import {lifeboatBanks,lifeboatOffsets,wellHalf} from '../src/lifeboat-wells.js';
import {locate} from '../src/ring-layout.js';
import {materials,station} from '../src/station.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const V=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const diff=(a,b)=>(a-b+540)%360-180;
const world=(pose,x,y,z)=>{
  const [u,v]=locate(pose,x,z);
  return V(u,y,v);
};
const placement=(pose,z)=>{
  const c=world(pose,0,0,z);
  return new Matrix4().makeRotationY(pose.angle).setPosition(c);
};
const near=(a,b)=>assert.ok(Math.abs(a-b)<.002,a+' != '+b);
let raw,finished;

test('six paired lifeboat banks align to the unoccupied ventral meridians',()=>{
  raw=buildHabitat(materials(),panes);
  raw.updateWorldMatrix(true,true);
  const banks=raw.getObjectByName('Habitat lifeboat wells');
  assert.equal(lifeboatBanks.length,6);
  assert.equal(banks.children.length,6);
  for(const [i,{theta,pose}] of lifeboatBanks.entries()){
    const bank=banks.children[i];
    assert.equal(bank.children.length,2);
    assert.ok(Math.abs(diff(theta,lifeboatBanks[(i+1)%6].theta))>=45);
    assert.ok(courts.filter(c=>c.number===15).every(c=>Math.abs(diff(theta,c.theta))>2.25));
    assert.ok(liftAngles.every(a=>Math.abs(diff(theta,a))>2.25));
    assert.ok(landings.every(b=>diff(theta,b.theta)< -8.80||diff(theta,b.theta)>9.10));
    near(Math.hypot(bank.position.x,bank.position.z),260.56);
    near(bank.rotation.y,theta*Math.PI/180);
    for(const [j,tube] of bank.children.entries()){
      const actual=tube.getWorldPosition(V());
      const expected=world(pose,0,0,lifeboatOffsets[j]);
      assert.ok(actual.distanceTo(expected)<1e-7,'incorrect transverse orientation at '+theta);
    }
  }
});

test('each 4.30 m shaft is cut through the built shell and ends at a closed recessed door',()=>{
  finished=station();
  const scan=indexStructure(finished);
  const ray=new Raycaster();
  ray.far=6.2;
  function cast(pose,x,y,z,dy){
    ray.set(world(pose,x,y,z),V(0,dy,0));
    return ray.intersectObject(raw)[0];
  }
  let shallowest=Infinity;
  for(const {theta,pose} of lifeboatBanks){
    for(const offset of lifeboatOffsets){
      const volume=clearanceBox(-wellHalf+.001,wellHalf-.001,-20.85,-19.984,-wellHalf+.001,wellHalf-.001);
      const hits=scan(placement(pose,offset),volume);
      assert.deepEqual(hits,[],theta+' / '+offset+' casing or hull crosses the launch tube');
      const inside=cast(pose,0,-19.66,offset,-1);
      near(inside.point.y,-20.858);
      assert.ok(inside.point.y< -20.35-.45,'insufficient clearance below boat');
      for(const x of [-2.10,0,2.10])for(const z of [-2.10,0,2.10]){
        const outside=cast(pose,x,-26.5,offset+z,1);
        assert.ok(outside&&outside.point.y>=-21.28&&outside.point.y<=-21.05,theta+' / '+offset+' pressure face is obstructed or open');
        assert.ok(outside.face.normal.y<-.999,theta+' / '+offset+' pressure face does not face outward');
        shallowest=Math.min(shallowest,outside.point.y+21.81);
      }
      for(const side of [-2.62,2.62]){
        const original=cast(pose,side,-26.5,offset,1);
        assert.ok(original&&original.point.y>=-22.03&&original.point.y<=-20.70,theta+' / '+offset+' adjacent armor missing');
      }
    }
    const divider=cast(pose,0,-26.5,0,1);
    assert.ok(divider&&divider.point.y<=-20.70,theta+' neighboring well apertures have cut into each other');
  }
  assert.ok(shallowest>=.52);
});

for(const rebuilt of [false,true])test('compact mouths retain their bevels and every outer wall reaches the actual pressure cap, rebuilt='+rebuilt,()=>{
  const model=buildHabitat(materials(),panes,{compactLegacyCaps:true,rebuildHabitatCaps:rebuilt});
  model.updateWorldMatrix(true,true);
  const carriers=[];
  for(const section of model.children.filter(o=>o.name.startsWith('Habitat section '))){
    section.traverse(obj=>{
      if(obj.isMesh&&obj.material.name==='Titanium'&&obj.parent===section)carriers.push(obj);
    });
  }
  const banks=model.getObjectByName('Habitat lifeboat wells'), ray=new Raycaster();
  let direct=0,controls=0;
  for(const bank of banks.children)for(const tube of bank.children){
    const mouth=tube.getObjectByName('Recessed mouth return'), seat=tube.getObjectByName('Hidden well attachment return');
    assert.equal(seat.material,mouth.material);
    const old=mouth.geometry.attributes.position,newer=seat.geometry.attributes.position;
    assert.equal(mouth.geometry.index.count/3,24);
    assert.equal(seat.geometry.index.count/3,8);
    assert.equal(newer.count,8);
    for(let j=0;j<4;j++){
      const a=V().fromBufferAttribute(newer,j), b=V().fromBufferAttribute(newer,j+4);
      assert.deepEqual(a.toArray(),V().fromBufferAttribute(old,j+12).toArray());
      assert.equal(b.x,a.x);assert.equal(b.z,a.z);near(b.y,-20.65);
      near(Math.abs(a.x),2.36);near(Math.abs(a.z),2.36);
      const next=V().fromBufferAttribute(newer,(j+1)%4);
      // Each witness is an actual segment of the new return tested against
      // the original pressure triangles. A lifted return may not reach them.
      for(const t of [.25,.5,.75]){
        const start=a.clone().lerp(next,t).applyMatrix4(seat.matrixWorld);
        const end=start.clone();end.y+=b.y-a.y;
        ray.set(start,V(0,1,0));ray.far=end.y-start.y;
        const hits=ray.intersectObjects(carriers,false).filter(hit=>Math.abs(hit.point.y+20.70)<.001);
        assert.ok(hits.length,'Hidden wall failed direct pressure crossing '+bank.name+' / '+j+' / '+t);
        direct++;
        ray.set(start.clone().add(V(0,-3,0)),V(0,1,0));
        assert.equal(ray.intersectObjects(carriers,false).length,0,'Detached wall passed the same segment test');
        controls++;
      }
    }
    // The new four sides are outside the 4.30 m clear square. They cannot
    // obstruct a door ray inside the original shaft from either side.
    for(const u of [-2.10,0,2.10])for(const v of [-2.10,0,2.10]){
      ray.set(V(u,-26.5,v).applyMatrix4(tube.matrixWorld),V(0,1,0));ray.far=6.2;
      const hit=ray.intersectObject(model)[0];
      assert.ok(hit&&hit.object!==seat);
      assert.ok(hit.point.y>=-21.28&&hit.point.y<=-21.05);
    }
    ray.set(V(0,-19.66,0).applyMatrix4(tube.matrixWorld),V(0,-1,0));ray.far=6.2;
    const entrance=ray.intersectObject(model)[0];
    near(entrance.point.y,-20.858);
  }
  assert.equal(direct,12*4*3);
  assert.equal(controls,direct);
});
