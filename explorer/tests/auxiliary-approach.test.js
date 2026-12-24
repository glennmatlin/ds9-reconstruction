import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {cargoLink} from '../src/cargo-link-plan.js';
import {interior} from '../src/interior.js';
import {
  padBranch,secondaryLockSetback,secondaryPorts,secondaryReferenceRun,secondarySill
} from '../src/port-layout.js';
import {ringLockLayout} from '../src/ring-gates.js';
import {deck,locate,relative,ringLevel} from '../src/ring-layout.js';
import {dockingRadius} from '../src/ring-plan.js';
import {secondaryAidSites} from '../src/secondary-ports.js';
import {stops,visitorRadius,walker} from '../src/walk.js';
import {clearanceBox,indexStructure} from './clear-volumes.js';

const model=interior();
const berths=model.network.root.getObjectByName('Auxiliary berths');
const gates=model.network.root.getObjectByName('Docking Ring chamber gates');
const doorByName=new Map(model.roomDoors.map(door=>[door.name,door]));
const scan=indexStructure(model.network.root);
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.20);

test('the shortened liner keeps full-width fittings and a continuous passenger deck across each joint',()=>{
  assert.equal(secondaryReferenceRun,15.88);
  assert.equal(cargoLink.x,652.30);
  for(const [index,port] of secondaryPorts.entries()){
    const room=berths.getObjectByName(port.label);
    const liner=room.getObjectByName('Auxiliary berth passage liner');
    const pair=gates.getObjectByName(port.label+' pressure chambers');
    const start=port.end-secondaryLockSetback;
    const {mounts}=ringLockLayout;
    assert.ok(Math.abs(start-secondarySill-15.88)<1e-10);
    assert.ok(Math.abs(padBranch(port)-652.32)<1e-10);
    assert.equal(secondaryAidSites[index].x,secondarySill+3.98);
    assert.equal(liner.position.x,secondarySill);
    assert.equal(liner.scale.x,1);

    for(const gate of ['Inner gate','Transfer gate']){
      doorByName.get(port.label+' · '+gate).move(1);
    }
    pair.updateWorldMatrix(true,true);
    const parts=[room,pair];
    for(let step=0;step<=148;step++){
      const r=secondarySill+.05+step*(port.end-secondarySill-.79)/148;
      const nearGate=mounts.some(({x})=>Math.abs(r-start-x)<.20);
      for(const u of nearGate?[0]:[-1.14,0,1.14]){
        const [x,z]=locate(port,r,u);
        ray.ray.origin.set(x,deck+.18,z);
        const floor=ray.intersectObjects(parts)[0];
        assert.ok(floor&&Math.abs(floor.point.y-deck)<.014,port.label+' floor at '+[r,u]);
      }
    }
    for(const [x1,x2] of [[secondarySill+.08,start+.01],[start+.40,port.end-.76]]){
      const clear=clearanceBox(x1,x2,.028,2.05,-visitorRadius,visitorRadius);
      assert.deepEqual(scan(room.matrixWorld,clear),[],port.label+' standing clearance');
    }
    for(const gate of ['Inner gate','Transfer gate']){
      doorByName.get(port.label+' · '+gate).move(0);
    }
  }
});

test('every auxiliary berth can be reached from the ring and left through the same two gates',()=>{
  const visitor=walker(model),fast=new Set(['ShiftLeft']);
  const index=stops.length;
  const gap=([x,z],[u,v])=>Math.hypot(x-u,z-v);
  for(const port of secondaryPorts){
    const at=r=>locate(port,r,0);
    const start=at(dockingRadius);
    stops.push({name:port.label,point:start,yaw:0,level:ringLevel});
    try{visitor.jump(index);}finally{stops.pop();}
    for(const [r,place] of [
      [port.end-.78,'Auxiliary lock'],[padBranch(port),'Auxiliary berth'],[dockingRadius,'Docking Ring']
    ]){
      const target=at(r);
      for(let frame=0;frame<350&&gap(visitor.point,target)>.014;frame++){
        const dt=[.042,.055,.069][frame%3],before=visitor.point;
        visitor.update(fast,dt,target);
        assert.equal(visitor.floor,ringLevel);
        assert.ok(gap(visitor.point,before)<=3.45*dt+.002,port.label+' continuous step at '+r);
      }
      assert.ok(gap(visitor.point,target)<.015,port.label+' stopped en route to '+r);
      assert.equal(visitor.place,place);
      if(place==='Auxiliary lock'){
        for(let frame=0;frame<40;frame++)visitor.update(fast,.051,at(port.end+.72));
        const [out,side]=relative(port,visitor.point);
        assert.ok(Math.abs(out-(port.end-.32-visitorRadius))<.008&&Math.abs(side)<.001,
          port.label+' visitor should stop on the inner face of the terminal seal');
      }
    }
  }
});
