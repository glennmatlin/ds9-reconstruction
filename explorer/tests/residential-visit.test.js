import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {familyWalk} from '../src/family-plan.js';
import {homeViews,windowHomes} from '../src/residential-visit.js';
import {walker,stops} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';

const model=interior();
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

test('the apartment viewpoints and window plate are reachable at standing eye height',()=>{
  const w=walker(model);
  w.resize(1280,800);
  assert.equal(homeViews.length,19);
  for(const [i,view] of homeViews.entries()){
    assert.equal(stops.indexOf(view),407+i);
    w.jump(407+i);
    assert.equal(w.place,i<7?'Family quarters':i===7?'Inner gallery 12':windowHomes[+(i>14)].id);
    assert.ok(Math.abs(w.camera.position.y-(i<7?2.2:6.7))<.001);
    assert.ok(dist(w.point,view.point)<.005);
    if(i===6){
      assert.equal(w.context(),'Clear window');
      assert.equal(w.panelHit(.5,.5),true);
      w.use();assert.equal(w.context(),'Shade window');
      w.use();assert.equal(w.context(),'Clear window');
    }
  }
});

const familyLength=familyWalk.slice(1).reduce((n,p,i)=>n+dist(p,familyWalk[i]),0);
assert.ok(familyLength>66&&familyLength<76);
for(const [route,distance,height,rooms] of [
  ['family',familyLength,2.2,['Habitat Ring','Family quarters']],
  ['residences',188.98,6.7,['Inner gallery 12','Habitat Level 12',...windowHomes.map(h=>h.id)]]
])test(route+' visits every room and returns through real thresholds',t=>{
  for(const dt of [1/60,.074]){
    const w=walker(model),g=guidedWalk(w,route),anchor=w.point.slice();
    const visited=new Set([w.place]),floor=w.floor;
    let length=0;
    for(let time=0;time<225&&!g.done&&!g.error;time+=dt){
      const p=w.point.slice();
      g.tick(dt);
      const d=dist(p,w.point);
      assert.ok(d<=4.3*dt+.002);
      assert.equal(w.floor,floor);
      assert.ok(Math.abs(w.camera.position.y-height)<.001);
      visited.add(w.place);length+=d;
    }
    assert.equal(g.error,'');
    assert.ok(g.done);
    assert.equal(w.place,rooms[0]);
    assert.ok(dist(anchor,w.point)<.012);
    assert.deepEqual([...visited],rooms);
    assert.ok(Math.abs(length-distance)<.40);
    t.diagnostic(length.toFixed(2)+' m with '+dt.toFixed(4)+' s ticks');
  }
});
