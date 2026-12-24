import assert from 'node:assert/strict';
import test from 'node:test';
import {bladeAt,bladeLocal,bladeStacks} from '../src/blade-plan.js';
import {bladeMap} from '../src/blade-map.js';
import {controlPlan,controlStarts} from '../src/control-plan.js';
import {gondolaDoor,gondolaRear} from '../src/gondola-plan.js';
import {interior} from '../src/interior.js';
import {locate} from '../src/ring-layout.js';
import {inspection} from '../src/processing-visit.js';
import {stops,walker} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';

const geo=interior(),visitor=walker(geo);
visitor.resize(1360,810);
const keys=new Set(['ShiftLeft']);
const dt=.05;

test('all six control cabins and their 24 viewpoints connect back through the real crew doorway',()=>{
  const names=new Set(),rooms=new Set();
  for(const [i,view] of controlStarts.entries()){
    const area=bladeAt(view.level),plan=controlPlan(area);
    const index=stops.indexOf(view);
    assert.ok(index>=0);
    visitor.jump(index);
    assert.equal(visitor.place,plan.name);
    assert.ok(Math.abs(visitor.camera.position.y-area.y-1.64)<.001);
    assert.ok(Buffer.byteLength('Visit '+(index+1)+' - '+view.name)<64);
    assert.ok(bladeMap(view.level).labels.some(([, ,label])=>label===plan.name));
    names.add(view.name);
    if(i>=6)continue;
    const [outer,inner]=plan.path.map(p=>bladeLocal(area,p));
    assert.ok(Math.abs(outer[0]-(area.crew.station-area.crew.x))<.0001);
    assert.ok(Math.abs(inner[0]-gondolaRear)<.0001);
    for(const point of [outer,inner])assert.ok(Math.abs(point[1]-gondolaDoor.t)<.0001);
    const crew=area.crew,gate=locate(crew.pose,crew.jamb,2);
    const route=inspection(area).filter(s=>s.point).map(s=>s.point);
    const center=route.findIndex(p=>Math.hypot(p[0]-view.point[0],p[1]-view.point[1])<.01);
    assert.ok(center>1);
    const places=new Set();
    for(const p of [...route.slice(0,center).reverse(),...route,gate]){
      for(let k=0;k<180&&Math.hypot(p[0]-visitor.point[0],p[1]-visitor.point[1])>=.011;k++){
        visitor.update(keys,dt,p);
        places.add(visitor.place);
      }
      assert.ok(Math.hypot(p[0]-visitor.point[0],p[1]-visitor.point[1])<.011,area.id+' near '+p);
    }
    assert.ok(places.has('Gondola passage'));
    assert.equal(visitor.place,crew.id);
    rooms.add(area);
  }
  assert.equal(rooms.size,bladeStacks.length);
  assert.equal(names.size,24);
});

test('three crew lift rides and a walk to the slots return to the identical point in the terminal',t=>{
  for(let run=0;run<2;run++){
    const walk=guidedWalk(visitor,'control'),start=visitor.camera.position.clone(),places=new Set();
    let meters=0,ride=0;
    for(let i=0;i<7000&&!walk.done&&!walk.error;i++){
      const before=visitor.camera.position.clone(),rest=visitor.progress===null;
      walk.tick(dt);
      const delta=before.distanceTo(visitor.camera.position);
      assert.ok(delta<.852,'jump at '+walk.step);
      if(rest&&visitor.progress===null)meters+=delta;else ride+=delta;
      places.add(visitor.place);
    }
    assert.equal(walk.error,'');
    assert.ok(walk.done);
    assert.ok(places.has('Docking control gondola')&&places.has('Upper 3 · 39 · Crew mess'));
    assert.ok(start.distanceTo(visitor.camera.position)<.012);
    assert.ok(Math.abs(meters-135.05)<.2);
    assert.ok(Math.abs(ride-172.05)<.2);
    t.diagnostic(meters.toFixed(2)+' m on foot and '+ride.toFixed(2)+' m in the car');
  }
});
