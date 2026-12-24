import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {walker,stops} from '../src/walk.js';
import {floorGrid} from '../src/map.js';
import {ringLevel,relative} from '../src/ring-layout.js';
import {dockingRadius} from '../src/ring-plan.js';
import {guidedWalk} from '../src/tour.js';
import {portFour,portPoint,exitOffset,inBay,atPort} from '../src/port-four-plan.js';
import {cargoFourSite} from '../src/freight-plan.js';
import {portStarts,berthArc,portVisit} from '../src/port-four-visit.js';
import {cargoLink} from '../src/cargo-link-plan.js';
import {secondaryLockSetback,secondaryPorts} from '../src/port-layout.js';

const geo=interior(),w=walker(geo);
const distance=([x,z],[a,b])=>Math.hypot(a-x,b-z);
const places=['Crossover','Docking Ring','Freight inspection','Cargo Bay Four','Cargo airlock','Transfer gallery',
  'Cargo passage','Auxiliary berth','Auxiliary lock'];
test('Port Four addresses the north berth on the walking deck',()=>{
  assert.equal(portFour.theta,90);
  assert.ok(distance(atPort(638),[0,-638])<1e-9);
  assert.equal(secondaryPorts.filter(site=>site===portFour).length,1);
  assert.equal(cargoLink.port,portFour);
  assert.ok(Math.abs(cargoFourSite.theta-portFour.theta)<5);
  assert.equal(cargoFourSite.halfWidth*2,22.8);
  assert.equal(cargoFourSite.depth,25.6);
  for(const point of berthArc)assert.ok(Math.abs(Math.hypot(...point)-dockingRadius)<1e-6);
  const [x,z]=relative(cargoFourSite.pose,inBay(exitOffset,0));
  assert.ok(Math.abs(x-exitOffset)<1e-8&&Math.abs(z)<1e-8);
});

test('all terminal, transfer and freight starts belong to the same mapped deck',()=>{
  const grid=floorGrid(ringLevel,geo.walls[ringLevel]);
  assert.equal(grid.leak,false);
  const {start}=portVisit(stops);
  for(const [i,stop] of portStarts.entries()){
    assert.equal(stops[start+i],stop);
    assert.equal(stop.level,ringLevel);
    assert.equal(grid.cells[grid.index(stop.point)],2,stop.name);
  }
});

test('Bridge One to Port Four walks through the numbered bay and the cargo interlock and both port thresholds',t=>{
  for(const dt of [1/60,.075]){
    const tour=guidedWalk(w,'port');
    const path=[],names=[];
    let prev=w.point,length=0,seconds=0;
    for(;seconds<210&&!tour.done&&!tour.error;seconds+=dt){
      tour.tick(dt);
      assert.equal(w.floor,ringLevel);
      const now=w.point;
      const d=distance(prev,now);
      assert.ok(d<=dt*3.45+.001,'jump near '+w.place);
      if(w.place!==names.at(-1))names.push(w.place);
      if(w.place==='Auxiliary lock')path.push(portPoint(now)[0]);
      length+=d;prev=now;
    }
    assert.equal(tour.error,'');
    assert.ok(tour.done);
    assert.deepEqual(names,places);
    const lockStart=portFour.end-secondaryLockSetback;
    assert.ok(path[0]>=lockStart-.001&&path[0]<lockStart+.26);
    assert.ok(path.at(-1)>portFour.end-4.79);
    assert.ok(Math.abs(length-460.73)<.15);
    assert.ok(distance(w.point,atPort(portFour.end-4.76))<.017);
    t.diagnostic(length.toFixed(2)+' m, '+seconds.toFixed(2)+' s, '+names.join(' / '));
  }
});
