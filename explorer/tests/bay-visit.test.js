import assert from 'node:assert/strict';
import test from 'node:test';
import {stops,walker} from '../src/walk.js';
import {interior} from '../src/interior.js';
import {bayStarts} from '../src/bay-visit.js';
import {bayUpper,bayHeight,serviceBay,stair,upperY} from '../src/bay-plan.js';
import {landings} from '../src/hangar-layout.js';
import {deck,locate,relative,ringLevel} from '../src/ring-layout.js';
import {guidedWalk} from '../src/tour.js';

const model=interior(),w=walker(model);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const names=['Launch bay B','Boarding bridge','Cockpit','Runabout passage','Aft cabin',
  'Shuttle position 2','Module shop','Shuttle position 1','Service stairs','Mezzanine','Upper gallery']
  .map((s,i)=>i?'Bay B · '+s:s);

test('the directory reaches six galleries and the three separate runabouts',()=>{
  assert.equal(model.network.launch.facilities.length,6);
  assert.deepEqual(model.network.launch.fleet.map(v=>v.station.letter),['A','B','D']);
  assert.equal(bayStarts.length,28);
  assert.equal(new Set(bayStarts.map(s=>s.name)).size,28);
  for(const [i,entry] of bayStarts.entries()){
    assert.equal(stops.indexOf(entry),426+i);
    w.jump(i+426);
    const {letter}=serviceBay(w.point);
    assert.ok(entry.name.startsWith('Bay '+letter+' · '));
    assert.equal(w.place,entry.name.replace('Lift overlook','Upper gallery'));
    assert.ok(Math.abs(w.camera.position.y-deck-1.64-bayHeight(w.floor,w.point))<.001);
    const initial=w.point;
    w.update(new Set(),.05);
    assert.ok(distance(initial,w.point)<.002);
  }
});

test('each gallery connects through the same 6.27 m uninterrupted climb and descent',()=>{
  for(const site of landings){
    w.jump(stops.findIndex(s=>s.name==='Bay '+site.letter+' · Module shop'));
    const at=(x,z)=>locate(site.pose,x,z);
    const lower=at(19.43,stair.z),upper=at(31.34,stair.z);
    const keys=new Set();
    for(const [i,target] of [lower,upper,lower].entries()){
      let count=0,transitions=0;
      for(;count<240&&distance(w.point,target)>.011;count++){
        const y=w.camera.position.y,level=w.floor;
        w.update(keys,.055,target);
        const dy=w.camera.position.y-y;
        assert.ok(Math.abs(dy)<.061);
        if(i)assert.ok(i===1?dy>=-1e-8:dy<=1e-8);
        if(level!==w.floor){
          transitions++;
          const [u,z]=relative(site.pose,w.point);
          assert.ok(Math.abs(u-25.24)<.1&&Math.abs(z-stair.z)<.02);
        }
      }
      assert.equal(transitions,Number(i!==0));
      assert.equal(w.floor,i===1?bayUpper:ringLevel);
      assert.ok(distance(w.point,target)<.011);
      assert.ok(Math.abs(w.camera.position.y-deck-1.64-(i===1?upperY:0))<.001);
    }
  }
});

test('the maintenance trip visits both slips and returns to the same threshold',t=>{
  for(const dt of [1/60,.071]){
    const guide=guidedWalk(w,'maintenance'),seen=new Set([w.place]);
    const start=w.point;
    let length=0,changes=0,peak=0;
    for(let time=0;time<285&&!guide.done&&!guide.error;time+=dt){
      const before=w.point,level=w.floor,y=w.camera.position.y;
      guide.tick(dt);
      const d=distance(before,w.point);
      assert.ok(d<=dt*4.3+.0001);
      length+=d;
      if(w.floor!==level)changes++;
      const dh=Math.abs(w.camera.position.y-y);
      assert.ok(dh<=d*upperY/(stair.top-stair.x)+.0001);
      peak=Math.max(peak,dh);
      seen.add(w.place);
    }
    assert.equal(guide.error,'');
    assert.ok(guide.done);
    assert.equal(w.place,names[0]);
    assert.equal(changes,2);
    assert.deepEqual([...seen],names);
    assert.ok(distance(w.point,start)<.012);
    assert.ok(Math.abs(length-401.6)<.36);
    t.diagnostic(length.toFixed(2)+' m plan distance, maximum climb per tick '+peak.toFixed(3)+' m');
  }
});
