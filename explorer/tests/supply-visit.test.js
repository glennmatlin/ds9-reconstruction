import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {indexStructure,clearanceBox} from './clear-volumes.js';
import {walker,stops} from '../src/walk.js';
import {supplyRooms,supplyDecks,supplyStarts,supplyArc} from '../src/supply-plan.js';
import {supplyLines} from '../src/supply-lifts.js';
import {guidedWalk} from '../src/tour.js';
import {locate,arc} from '../src/ring-layout.js';
import {floorGrid} from '../src/map.js';

const geo=interior(),fit=geo.network.supplies;
const w=walker(geo);w.resize(1280,800);
const keys=new Set(['ShiftLeft']);
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.008;
function reach(p,y){
  for(let i=0;!near(w.point,p)&&i<420;i++){
    const eye=w.camera.position.clone();
    w.update(keys,.042,p);
    assert.ok(Math.abs(w.camera.position.y-y-1.64)<.006);
    assert.ok(eye.distanceTo(w.camera.position)<.15);
  }
  assert.ok(near(w.point,p),'Stopped at '+w.point+' approaching '+p);
}

test('the installed vessels and supply rooms have distinct envelopes clear of the station structure',()=>{
  const hits=indexStructure(geo.root,station());
  const {rooms,stocks}=fit;
  assert.equal(supplyRooms.length,23);
  assert.equal(rooms.length,23);
  assert.equal(stocks.length,96);
  assert.equal(new Set([...rooms,...stocks].map(f=>f.site.id)).size,119);
  for(const [kind,n,radius,length] of [['water',36,4.10,12.30],['nutrient',23,3.8,13.2],['medical',37,3.5,7.0]]){
    const ofKind=stocks.filter(o=>o.site.kind===kind);
    assert.equal(ofKind.length,n);
    for(const {unit,kit,site} of ofKind){
      const body=unit.children.find(obj=>obj.material.name==='Polysteel vessel shell');
      const shape=body.geometry;
      if(!shape.boundingBox)shape.computeBoundingBox();
      const {min,max}=shape.boundingBox;
      assert.ok(Math.abs(max.x-radius)<.001&&Math.abs(min.x+radius)<.001,site.id);
      assert.ok(Math.abs(max.z-min.z-length)<.001&&Math.abs(max.y-min.y-2*radius)<.001,site.id);
      assert.ok(Math.abs(min.y-.22)<.001&&Math.abs(kit.bounds.min.y)<.001,site.id);
      const box=kit.bounds.clone();box.min.y=.071;
      assert.deepEqual(hits(unit.matrixWorld,box,[unit]),[],site.id);
    }
  }
  for(const {site,unit} of rooms){
    assert.deepEqual(hits(unit.matrixWorld,clearanceBox(-7.59,7.59,.018,3.955,.09,17.59),[unit]),[],site.id);
  }
});

test('the original entrance reaches every supply lift and the walker can circulate through all four corridors and 23 rooms',()=>{
  const floor=floorGrid(0,geo.walls[0]);
  for(const {stops:[p],name} of supplyLines){
    for(const d of [-1.42,0,1.34])assert.equal(floor.cells[floor.index(locate(p,0,d))],2,name);
  }
  for(const {level,y} of supplyDecks){
    w.jump(stops.indexOf(supplyStarts.find(s=>s.level===level)));
    let angle=93;
    const ordered=fit.rooms.filter(r=>r.site.level===level).sort((a,b)=>
      (a.site.theta+267)%360-(b.site.theta+267)%360);
    for(const {site,kit} of ordered){
      const b=site.theta<93?site.theta+360:site.theta;
      for(const p of supplyArc(angle,b))reach(p,y);
      for(const point of kit.path)reach(locate(site.pose,...point),y);
      reach(arc(b,83),y);angle=b;
    }
    for(const p of supplyArc(angle,453))reach(p,y);
  }
});

test('the water and provisions tour returns to the delivery ring without a camera cut',t=>{
  for(const dt of [.016,.05,.071]){
    const tour=guidedWalk(w,'supplies'),places=new Set();
    let d=0,time=0;
    for(;time<450&&!tour.done&&!tour.error;time+=dt){
      const eye=w.camera.position.clone();
      tour.tick(dt);
      const distance=eye.distanceTo(w.camera.position);
      assert.ok(distance<10*dt,'camera discontinuity at '+tour.step);
      d+=distance;places.add(w.place);
    }
    assert.equal(tour.error,'');
    assert.equal(w.floor,0);
    assert.ok(tour.done&&near(w.point,locate(supplyLines[2].stops[0],0,2.76)));
    for(const name of ['Supply lift 3','Mixing plant 6','Food warehouse 1','Water gallery',
      'Fluid gallery','Nutrient gallery','Air handlers 3','Delivery loop · Arc 1'])assert.ok(places.has(name),name);
    assert.ok(d>685&&d<696);
    t.diagnostic(d.toFixed(2)+' m over '+time.toFixed(2)+' s at '+dt+' s steps');
  }
});
