import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Raycaster,Vector3} from 'three';
import {interior} from '../src/interior.js';
import {cargoFourSite} from '../src/freight-plan.js';
import {secondaryLockSetback,secondaryPorts,socketBacking} from '../src/port-layout.js';
import {cargoLink} from '../src/cargo-link-plan.js';
import {
  atPort,portFour,atReturn,exitOffset,inBay,portPoint,returnPath,innerPlane,outerPlane,lockPoint
} from '../src/port-four-plan.js';
import {deck,relative,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {stops,visitorRadius,walker} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const geo=interior(),shell=station();
const gallery=geo.network.root.getObjectByName('Port Four transfer gallery');
const arch=geo.network.root.getObjectByName('Cargo exit arch');
const gate=geo.network.root.getObjectByName('Cargo exit gate');
const door=geo.roomDoors.find(d=>d.name==='Cargo exit');
const outer=geo.roomDoors.find(d=>d.name==='Gallery shutter');
const outside=geo.network.root.getObjectByName('Gallery shutter gate');
const second=geo.network.root.getObjectByName('Gallery shutter arch');
const chamber=geo.network.root.getObjectByName('Cargo Bay Four personnel chamber');
assert.ok(outer&&outside&&second&&chamber);
const bay=geo.network.freight.getObjectByName(cargoFourSite.id);
const berth=geo.network.root.getObjectByName(cargoLink.port.label);
const hold=geo.network.freight.getObjectByName(cargoLink.freight.id);
assert.ok(gallery&&arch&&gate&&door&&bay&&berth&&hold);

const route=[
  inBay(0,7.25),inBay(-3.75,2.24),inBay(exitOffset,1.41),
  ...returnPath.toReversed(),atPort(652.30,-16),atPort(652.30,0),
];
const geometry=[bay,gallery,arch,gate,berth,hold,second,outside,chamber];
const fast=new Set(['ShiftLeft']);
const V=(...p)=>new Vector3(...p);
const ray=new Raycaster();
const up=V(0,1,0),down=V(0,-1,0);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const headroom=2.05,relief=.026,radius=visitorRadius;
const rounded=n=>+n.toFixed(3);
const at=p=>portPoint(p).map(rounded);

test('the Port Four sign hangs inside its approach and no cabin fittings occupy a docking mouth',()=>{
  const board=geo.network.root.getObjectByName('Approach to Docking Port Four');
  const scan=indexStructure(geo.network.root);
  assert.ok(board);
  for(const p of secondaryPorts){
    const basis=new Matrix4().makeRotationY(p.angle).setPosition(0,deck,0);
    const clear=clearanceBox(socketBacking-.04,p.end+45,-2,5.2,-4,4);
    assert.deepEqual(scan(basis,clear),[],p.label+' exterior');
  }
  const r=portFour.end-secondaryLockSetback-1.38;
  for(const side of [-1,1]){
    const [x,z]=atPort(r,side*1.22);
    ray.set(V(x,deck+2.41,z),up);ray.near=.001;ray.far=1;
    const hit=ray.intersectObject(board)[0];
    assert.ok(hit&&Math.abs(hit.point.y-deck-2.579)<.003);
    const roof=ray.intersectObject(berth)[0];
    const [top]=ray.intersectObject(board).slice(-1);
    assert.ok(roof&&top&&top.point.y>=roof.point.y&&top.point.y<roof.point.y+.04);
  }
});

function bodyPrism(a,b){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  return {
    frame:new Matrix4().makeRotationY(Math.atan2(dx,dz)).setPosition(a[0],deck,a[1]),
    bounds:clearanceBox(-radius,radius,relief,headroom+relief,-radius,Math.hypot(dx,dz)+radius),
  };
}

function floorRay(x,z){
  ray.set(V(x,deck+.058,z),down);
  ray.near=.001;ray.far=.113;
  return ray.intersectObjects(geometry)[0];
}

function heightAt(x,z){
  const support=floorRay(x,z);
  if(support)return support.point.y;
  // Precisely at a butt seam, either transformed triangle can lose a
  // point to rounding. Require support immediately on both sides.
  for(const [dx,dz] of [[.00011,0],[0,.00011]]){
    const a=floorRay(x-dx,z-dz),b=floorRay(x+dx,z+dz);
    if(a&&b&&Math.abs(a.point.y-b.point.y)<.002)return Math.min(a.point.y,b.point.y);
  }
}

function doorView(x,y,a,b,roots){
  const [x0,z0]=inBay(x,a),[x1,z1]=inBay(x,b);
  ray.set(V(x0,deck+y,z0),V(x1-x0,0,z1-z0).normalize());
  ray.near=.002;ray.far=Math.hypot(x1-x0,z1-z0)-.001;
  return ray.intersectObjects(roots)[0];
}

test('the open Cargo Bay Four crossing has a real floor and standing volume all the way to the port tee',t=>{
  // Inspect the continuous opening without dynamic leaves, then drive
  // both gates with the real controller below.
  door.move(1);outer.move(1);
  const scan=indexStructure(shell,geo.root);
  assert.ok(atReturn(route[4])||atReturn(route[5]));
  let samples=0,least=Infinity;
  for(const [i,b] of route.slice(1).entries()){
    const a=route[i],L=distance(a,b),{frame,bounds}=bodyPrism(a,b);
    const hits=scan(frame,bounds,[],8);
    assert.deepEqual(hits,[],'body sweep from '+at(a)+' to '+at(b));
    const steps=Math.ceil(L/.105);
    const nx=(a[1]-b[1])/L,nz=(b[0]-a[0])/L;
    for(let j=0;j<=steps;j++)for(const offset of [-radius,0,radius]){
      const x=a[0]+(b[0]-a[0])*j/steps+nx*offset;
      const z=a[1]+(b[1]-a[1])*j/steps+nz*offset;
      const y=heightAt(x,z);
      assert.ok(Number.isFinite(y)&&Math.abs(y-deck)<relief,'floor at '+at([x,z])+' resolves to '+y);
      ray.set(V(x,Math.max(y,deck)+relief,z),up);
      ray.near=.001;ray.far=15;
      const ceiling=ray.intersectObjects(geometry)[0];
      const delta=ceiling?.point.y-y;
      assert.ok(delta>=headroom,'roof at '+at([x,z])+' '+ceiling?.object.name+' has '+delta+' m headroom');
      least=Math.min(least,delta);
      samples++;
    }
  }
  t.diagnostic(samples+' floor/roof samples, minimum measured headroom '+least.toFixed(3)+' m');
});

test('the real shutter seals the center when closed and leaves the opposite walls solid when open',()=>{
  door.move(0);
  gate.updateWorldMatrix(true,true);
  for(const h of [.53,1.64,2.05]){
    const closed=doorView(exitOffset,h,.69,-1.27,[gate]);
    assert.ok(closed,'closed panel should interrupt sight at '+h+' m');
    assert.ok(Math.abs(relative(cargoFourSite.pose,[closed.point.x,closed.point.z])[1]-.10)<.09);
  }
  door.move(1);
  gate.updateWorldMatrix(true,true);
  for(const h of [.53,1.64,2.05]){
    for(const u of [-radius,0,radius]){
      assert.equal(doorView(exitOffset+u,h,.69,-1.27,[...geometry,shell]),undefined,
        'open aperture at '+[u,h]);
    }
  }
  for(const u of [-1.19,1.19]){
    assert.ok(doorView(exitOffset+u,1.64,.69,-1.27,[...geometry,shell]),'threshold wall beside the opening at '+u);
  }
});

test('both directions and a mid-cycle reversal keep one real cargo shutter fully seated',()=>{
  const shut=d=>d.children.every(leaf=>Math.abs(Math.abs(leaf.position.x)-.49)<1e-7);
  const middle=(innerPlane+outerPlane)/2;
  const index=stops.findIndex(s=>s.name==='Cargo airlock');
  assert.ok(index>=0);
  for(const dt of [1/60,.068])for(const keys of [new Set(),fast]){
    const w=walker(geo,shell);
    w.jump(index);
    assert.ok(shut(gate)&&shut(outside));
    const checkedStep=target=>{
      w.update(keys,dt,target);
      assert.ok(shut(gate)||shut(outside),'both shutters unseated at '+w.point);
    };
    for(const z of [.94,-4.36,-2.65,-1.41,-2.34,.94,middle]){
      const target=lockPoint(0,z);
      for(let step=0;distance(w.point,target)>.01&&step*dt<7;step++)checkedStep(target);
      assert.ok(distance(w.point,target)<.01,'stalled at '+w.point);
      if(z===.94)assert.ok(!shut(gate));
      if(z===-4.36)assert.ok(!shut(outside));
    }
    for(let t=0;t<.5;t+=dt)checkedStep(null);
    assert.ok(shut(gate)&&shut(outside));
    assert.equal(w.place,'Cargo airlock');
  }
});

test('the normal walker opens the gate and follows the crossing in both directions at brisk pace',()=>{
  for(const dt of [.026,.068]){
    const w=walker(geo,shell);
    const initial=stops.length;
    const [x,z]=route[0];
    stops.push({name:'Cargo Bay Four passage test',point:[x,z],yaw:0,level:ringLevel});
    try{w.jump(initial);}finally{stops.pop();}
    const visited=new Set();
    const crossings=[0,0];
    for(const points of [route,route.toReversed()]){
      for(const target of points.slice(1)){
        const limit=18+Math.ceil(distance(w.point,target)/(dt*2.9));
        for(let i=0;i<limit&&distance(w.point,target)>.007;i++){
          const before=w.point;
          w.update(fast,dt,target);
          const after=w.point;
          assert.equal(w.floor,ringLevel);
          assert.ok(distance(before,after)<dt*3.46+.001,'invalid discontinuity near '+at(after));
          visited.add(w.place);
          const [u,d]=relative(cargoFourSite.pose,after);
          if(Math.abs(u-exitOffset)>.59)continue;
          const which=[innerPlane,outerPlane].findIndex(plane=>Math.abs(d-plane)<.64);
          if(which<0)continue;
          const {frame,bounds}=bodyPrism(before,after);
          const animated=indexStructure(which===0?gate:outside);
          assert.deepEqual(animated(frame,bounds),[],'moving shutter near '+[u,d].map(rounded));
          crossings[which]++;
        }
        assert.ok(distance(w.point,target)<.008,w.place+' blocks '+at(target)+' from '+at(w.point));
      }
    }
    assert.ok(crossings.every(n=>n>9));
    assert.ok(visited.has('Cargo airlock'));
    assert.ok(visited.has('Cargo Bay Four')&&visited.has('Transfer gallery')&&visited.has('Cargo passage'));
  }
});
