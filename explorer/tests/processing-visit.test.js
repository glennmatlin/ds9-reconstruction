import assert from 'node:assert/strict';
import test from 'node:test';
import {bladeAt,bladeStacks} from '../src/blade-plan.js';
import {bladeMap} from '../src/blade-map.js';
import {locate} from '../src/ring-layout.js';
import {interior} from '../src/interior.js';
import {oreManifolds} from '../src/ore-manifold.js';
import {oreLines} from '../src/ore-line-plan.js';
import {processingStarts,processPlan} from '../src/processing-plan.js';
import {inspection} from '../src/processing-visit.js';
import {stops,walker} from '../src/walk.js';
import {guidedWalk} from '../src/tour.js';
import {processorSplice} from '../src/processor-plan.js';
import {sortingCollars} from '../src/sorting-plan.js';

const geo=interior(),visitor=walker(geo);
visitor.resize(1360,810);
const keys=new Set(['ShiftLeft']);
const dt=.05;

test('each of the 12 ore lines feeds three floor collars and one shared separator chamber',()=>{
  assert.equal(oreManifolds.length,48);
  assert.ok(geo.network.oreFeeds.children.length<=2);
  for(const line of oreLines){
    const branches=oreManifolds.filter(p=>p.tip===line.tip&&line.q===p.side);
    assert.deepEqual(branches.map(b=>b.area.n),[2,3,4,27]);
    for(const b of branches){
      const {area,side,axisPoints}=b;
      const [u,y,t]=axisPoints[0];
      const i=line.axisPoints.findIndex(p=>(p[1]-y)*b.tip.sign<0);
      const [x,a,z]=line.axisPoints[i-1],[X,A,Z]=line.axisPoints[i];
      const f=(y-a)/(A-a);
      assert.ok(Math.hypot(u-x-f*(X-x),t-z-f*(Z-z))<.0001);
      const port=processorSplice(area)??sortingCollars(area).find(p=>p.side===side);
      const end=area.n===27?1.35+side*2.30:side*15;
      assert.deepEqual(axisPoints.at(-1),[port.u,port.y,end]);
      assert.ok(b.length>15&&b.length<44);
    }
  }
});

test('all 36 crew connections and 45 camera locations work in the assembled model',()=>{
  const rooms=new Set(),names=new Set();
  for(const [i,view] of processingStarts.entries()){
    const area=bladeAt(view.level);
    const index=stops.indexOf(view);
    visitor.jump(index);
    assert.equal(visitor.place,view.role);
    assert.ok(Math.abs(visitor.camera.position.y-area.y-1.64)<.001);
    assert.ok(Buffer.byteLength('Visit '+(index+1)+' - '+view.name)<64);
    const plan=processPlan(area);
    assert.ok(bladeMap(view.level).labels.some(([, ,label])=>label===plan.name));
    names.add(view.name);
    if(i>=36)continue;
    const crew=area.crew,gate=locate(crew.pose,crew.jamb,2);
    const route=inspection(area).filter(s=>s.point).map(s=>s.point);
    const center=route.findIndex(p=>Math.hypot(p[0]-view.point[0],p[1]-view.point[1])<.01);
    assert.ok(center>1);
    for(const p of [...route.slice(0,center).reverse(),...route,gate]){
      for(let k=0;k<180&&Math.hypot(p[0]-visitor.point[0],p[1]-visitor.point[1])>=.011;k++){
        visitor.update(keys,dt,p);
      }
      assert.ok(Math.hypot(p[0]-visitor.point[0],p[1]-visitor.point[1])<.011,area.id+' near '+p);
    }
    assert.equal(visitor.place,crew.id);
    rooms.add(area);
  }
  assert.equal(rooms.size,bladeStacks.length*6);
  assert.equal(names.size,45);
});

test('inspection returns by the same crew lift after visiting the vessel and the sorting tables',t=>{
  for(let run=0;run<2;run++){
    const walk=guidedWalk(visitor,'processing'),start=visitor.camera.position.clone(),places=new Set();
    let meters=0;
    for(let i=0;i<9000&&!walk.done&&!walk.error;i++){
      const before=visitor.camera.position.clone(),rest=visitor.progress===null;
      walk.tick(dt);
      const delta=before.distanceTo(visitor.camera.position);
      assert.ok(delta<.852,'jump at '+walk.step);
      if(rest&&visitor.progress===null)meters+=delta;
      places.add(visitor.place);
    }
    assert.equal(walk.error,'');
    assert.ok(walk.done);
    assert.ok(places.has('Manual ore sorting')&&places.has('Separator inspection gallery'));
    assert.ok(start.distanceTo(visitor.camera.position)<.012);
    assert.ok(Math.abs(meters-205.96)<.2);
    t.diagnostic(meters.toFixed(2)+' m on foot');
  }
});
