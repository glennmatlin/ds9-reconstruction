import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector2} from 'three';
import {interior} from '../src/interior.js';
import {stops,walker} from '../src/walk.js';
import {deckGrid} from '../src/deck-grid.js';
import {plants,staffMap,serviceLines} from '../src/service-plan.js';
import {serviceStarts} from '../src/service-stops.js';
import {guidedWalk} from '../src/tour.js';
import {arc} from '../src/ring-layout.js';

const model=interior();
const w=walker(model);
w.resize(1550,980);

test('Each maintenance camera can reach its landing on the walkable side of the pressure partitions',()=>{
  assert.deepEqual(stops.slice(97,119),serviceStarts);
  for(const area of plants){
    const plan=staffMap(area);
    const grid=deckGrid(model.walls[area.level],plan.start,.24);
    assert.equal(grid.leak,false);
    for(const stop of serviceStarts.filter(s=>s.level===area.level)){
      assert.equal(grid.cells[grid.index(stop.point)],2,stop.name);
      w.jump(stops.indexOf(stop));
      assert.ok(Math.abs(w.camera.position.y-area.y-1.64)<1e-4);
      assert.ok(w.point.every((x,i)=>x>plan.bounds[i]&&x<plan.bounds[i+2]));
    }
  }
});

for(const [index,name,room] of [[0,'engineering','Low-g laboratory 2'],[1,'utility','Fabrication 7']]){
  test(name+' walk rides all four stops, visits the rooms and returns on foot',()=>{
    const line=serviceLines[index];
    const route=guidedWalk(w,name);
    const places=new Set();
    const floors=[w.floor];
    let distance=0,t=0;
    while(!route.done&&!route.error&&t<240){
      const eye=w.camera.position.clone(),last=w.point.slice();
      const dt=[.016,.047,.022,.035][route.step%4];
      route.tick(dt);t+=dt;
      assert.ok(w.camera.position.distanceTo(eye)<=17*dt+.005,'discontinuous movement at '+route.step);
      if(w.floor!==floors.at(-1))floors.push(w.floor);
      else distance+=Math.hypot(...w.point.map((x,i)=>x-last[i]));
      places.add(w.place);
    }
    assert.equal(route.error,'');
    assert.ok(route.done);
    assert.deepEqual(floors,[...line.stops.map(s=>s.level),line.stops[0].level]);
    assert.ok(places.has(room));
    assert.equal(w.place,'Core circuit');
    assert.ok(w.point.every((x,i)=>Math.abs(x-arc(line.theta,80)[i])<.013));
    assert.ok(Math.abs(distance-(index?248:205.24))<.3);
  });
}

test('the three lower plant visits look directly at the named machinery',()=>{
  model.root.updateMatrixWorld(true);
  const ray=new Raycaster();
  for(const [index,name,range] of [
    [115,'Horizontal bulk tank 3',18.21],
    [116,'Vertical surge tank 5',9.08],
    [110,'Fusion chamber 2',12.12],
  ]){
    w.jump(index);
    w.camera.updateMatrixWorld();
    ray.setFromCamera(new Vector2(),w.camera);
    const hit=ray.intersectObjects([model.network.column.root,model.network.serviceDecks])[0];
    assert.equal(hit?.object.parent.name,name);
    assert.ok(Math.abs(hit.distance-range)<.2,name+' at '+hit.distance);
  }
});
