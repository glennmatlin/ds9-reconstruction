import test from 'node:test';
import assert from 'node:assert/strict';
import {interior} from '../src/interior.js';
import {rescueAt,rescueBanks,rescueY} from '../src/rescue-plan.js';
import {escapePath,rescueStarts} from '../src/rescue-visit.js';
import {locate} from '../src/ring-layout.js';
import {guidedWalk} from '../src/tour.js';
import {walker,stops} from '../src/walk.js';

const geo=interior(),observer=walker(geo);
observer.resize(1360,810);

test('the 12 retained boats and 35 standard pods have distinct cabins and floor-accurate views',()=>{
  assert.equal(geo.network.rescue.decks.length,13);
  const count=kind=>rescueBanks.filter(b=>b.kind===kind).flatMap(b=>b.boats).length;
  assert.equal(count('habitat'),12);
  assert.equal(count('lower')+count('upper')+count('docking'),35);
  const ids=new Set();
  for(const b of rescueBanks){
    for(const {name,t} of b.boats){
      ids.add(name);
      const p=locate(b.pose,b.podX,t);
      const v=rescueAt(b.level,p);
      assert.equal(v.bank,b);
      assert.equal(rescueY(v),b.boardY);
    }
  }
  assert.equal(ids.size,47);
  assert.equal(rescueStarts.length,66);
  for(const view of rescueStarts){
    const i=stops.indexOf(view);
    observer.jump(i);
    assert.equal(observer.floor,view.level);
    assert.ok(Math.abs(observer.camera.position.y-view.y-1.64)<.001);
    if(ids.has(view.name))assert.equal(observer.place,view.name);
  }
});

test('walks from the public circuits reach every escape cabin and return without a position cut',t=>{
  const standard={habitat:63.56,lower:69.91,upper:126.41,docking:154.67};
  let distance=0,count=0;
  for(const b of rescueBanks){
    const start=stops.find(s=>s.name===b.name);
    const [sx,sz]=locate(b.pose,-2.30,0);
    assert.deepEqual(start.point,[sx,sz]);
    const route=b.kind==='habitat'?'lifeboats':'asrv';
    observer.jump(stops.indexOf(start));
    guidedWalk(observer,route);
    assert.equal(observer.active,stops.indexOf(start),'bank selected by directory address');
    for(const [i,boat] of b.boats.entries()){
      observer.jump(stops.findIndex(s=>s.name===boat.name));
      const guide=guidedWalk(observer,route);
      const origin=observer.camera.position.clone();
      assert.equal(observer.active,stops.indexOf(start));
      const rooms=new Set();
      let length=0;
      for(let tick=0;tick<10000&&!guide.done&&!guide.error;tick++){
        const prior=observer.camera.position.clone();
        guide.tick(.05);
        const delta=prior.distanceTo(observer.camera.position);
        assert.ok(delta<.181,boat.name+' discontinuity at '+guide.step+' of '+delta);
        length+=delta;
        rooms.add(observer.place);
        assert.equal(observer.floor,b.level);
      }
      assert.equal(guide.error,'');
      assert.ok(guide.done);
      assert.ok(rooms.has(boat.name),boat.name);
      if(b.stairs||b.rise)assert.ok(rooms.has(b.name+' · Stairs'));
      assert.ok(rooms.has(b.name+' · Boarding'));
      assert.ok(origin.distanceTo(observer.camera.position)<.012);
      if(i===0)assert.ok(Math.abs(length-standard[b.kind])<.12,b.id+' '+length);
      count++;distance+=length;
    }
  }
  assert.equal(count,47);
  t.diagnostic(count+' round trips, '+distance.toFixed(2)+' m');
});

test('actual tread height and eye motion differ by no more than half a riser on the full route',()=>{
  for(const b of rescueBanks){
    const path=escapePath(b);
    const h=Math.abs(b.boardY-b.entryY)/(b.stairs?b.stairs.treads*b.stairs.flights:b.rise?.treads??1);
    assert.ok(h<.18);
    for(const [i,p] of path.entries()){
      if(!i)continue;
      const a=path[i-1],n=Math.ceil(Math.hypot(p[0]-a[0],p[1]-a[1])/.04);
      for(let j=0;j<=n;j++){
        const v=rescueAt(b.level,[a[0]+(p[0]-a[0])*j/n,a[1]+(p[1]-a[1])*j/n]);
        if(v)assert.ok(Math.abs(rescueY(v)-rescueY(v,true))<=h/2+.00001);
      }
    }
  }
});
