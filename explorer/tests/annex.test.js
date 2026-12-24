import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {indexStructure,clearanceBox} from './clear-volumes.js';
import {stops,walker} from '../src/walk.js';
import {annexStarts,annexRadius,lowerLoops} from '../src/annex-plan.js';
import {annexLines} from '../src/annex-lifts.js';
import {guidedWalk} from '../src/tour.js';
import {locate,arc,ringLevel} from '../src/ring-layout.js';
import {supplyArc} from '../src/supply-plan.js';
import {floorGrid} from '../src/map.js';
import {surveyServiceDeck} from './service-survey.js';

const geo=interior(),hull=station(),fit=geo.network.annex;
const w=walker(geo);w.resize(1280,800);
const keys=new Set(['ShiftLeft']);

test('all 87 water tanks, eight food warehouses, service rooms and pressure tanks have physical space',()=>{
  const hits=indexStructure(geo.root,hull);
  const {rooms,stocks}=fit;
  const allWater=[...stocks,...geo.network.supplies.stocks.filter(s=>s.site.kind==='water')];
  const warehouses=[...rooms,...geo.network.supplies.rooms].filter(r=>r.site.kind==='warehouse');
  assert.equal(rooms.length,19);
  assert.equal(stocks.length,51);
  assert.deepEqual([33,ringLevel,25].map(l=>allWater.filter(s=>s.site.level===l).length),[36,19,32]);
  assert.equal(new Set(allWater.map(s=>s.site.id)).size,87);
  assert.equal(new Set(warehouses.map(s=>s.site.id)).size,8);
  assert.deepEqual([32,34,ringLevel,36].map(l=>warehouses.filter(s=>s.site.level===l).length),[2,2,2,2]);
  for(const {unit,kit,site} of stocks){
    const box=kit.bounds.clone();box.min.y=.071;
    assert.deepEqual(hits(unit.matrixWorld,box,[unit]),[],site.id);
  }
  const contents=[];
  for(const {site,unit,kit} of rooms){
    assert.deepEqual(hits(unit.matrixWorld,clearanceBox(-7.41,7.41,.051,3.944,.25,17.51),[unit]),[],site.id);
    if(site.kind!=='air')continue;
    assert.equal(kit.vessels.length,8);
    for(const {kind,unit:template,kit:v} of kit.vessels){
      const copy=unit.getObjectByName(template.name);
      assert.ok(copy,template.name);
      assert.notEqual(copy,template);
      contents.push(kind);
      const body=copy.children.find(c=>c.material.name==='Polysteel vessel shell').geometry;
      if(!body.boundingBox)body.computeBoundingBox();
      const {min,max}=body.boundingBox;
      assert.ok(Math.abs(max.x-min.x-(kind==='air'?1.2:3.1))<.001);
      assert.ok(Math.abs(max.z-min.z-(kind==='air'?3.6:6.8))<.001);
      const box=v.bounds.clone();box.min.y=.052;
      assert.deepEqual(hits(copy.matrixWorld,box,[copy]),[],site.id+' '+template.name);
    }
  }
  assert.equal(contents.filter(k=>k==='air').length,24);
  assert.equal(contents.filter(k=>k==='largeAir').length,24);
});

test('the central stores can be reached through the continuous aisle around both ward notches',()=>{
  const grid=floorGrid(ringLevel,geo.walls[ringLevel]);
  const free=p=>assert.equal(grid.cells[grid.index(p)],2,p.toString());
  assert.equal(grid.leak,false);
  for(let i=0;i<3600;i++)free(arc(i/10,19.68));
  for(const t of [60,240])for(let j=197;j<=(t===60?430:800);j++)free(arc(t,j/10));
  for(const {site,kit} of fit.rooms.filter(r=>r.site.level===ringLevel)){
    for(const p of kit.path)free(locate(site.pose,...p));
    for(let d=0;d<9;d+=.1)free(locate(site.pose,0,-d));
  }
  for(const {point} of annexStarts.filter(s=>s.level===ringLevel))free(point);
});

for(const {level,number,y} of lowerLoops)test('Level '+number+' has continuous support and clearance in every connected room',t=>{
  const grid=floorGrid(level,geo.walls[level]);
  const free=p=>assert.equal(grid.cells[grid.index(p)],2,p.toString());
  assert.equal(grid.leak,false);
  for(const car of fit.cars){
    const stop=car.line.stops.find(s=>s.level===level);
    car.draw(stop.center,stop.index,1);
    for(const d of [-1.42,0,1.34])free(locate(stop,0,d));
  }
  for(const {point} of annexStarts.filter(s=>s.level===level))free(point);
  for(let i=0;i<3600;i++)free(arc(i/10,annexRadius));
  const {checked,missingBed,missingRoof,low,vertical,examples}=surveyServiceDeck(grid,y,y+4.14,geo.root,hull);
  assert.equal(checked,grid.pending.length);assert.ok(checked>270000);
  t.diagnostic(checked+' reachable points');
  assert.equal(missingBed+missingRoof+low+vertical.length,0,JSON.stringify({missingBed,missingRoof,low,vertical:vertical.slice(0,3),examples}));
  const reach=p=>{
    const remaining=()=>Math.hypot(p[0]-w.point[0],p[1]-w.point[1]);
    for(let i=0;i<255&&remaining()>.008;i++){
      const eye=w.camera.position.clone();w.update(keys,.049,p);
      assert.ok(eye.distanceTo(w.camera.position)<.18);
      assert.ok(Math.abs(w.camera.position.y-y-1.64)<.006);
    }
    assert.ok(remaining()<.009,'Obstructed toward '+p);
  };
  w.jump(stops.indexOf(annexStarts.find(s=>s.level===level)));
  let theta=149;
  const ordered=fit.rooms.filter(r=>r.site.level===level).sort((a,b)=>
    (a.site.theta+211)%360-(b.site.theta+211)%360);
  for(const {site,kit} of ordered){
    const next=site.theta<149?site.theta+360:site.theta;
    for(const p of supplyArc(theta,next,annexRadius))reach(p);
    for(const p of kit.path)reach(locate(site.pose,...p));
    reach(arc(next,annexRadius));theta=next;
  }
  for(const p of supplyArc(theta,509,annexRadius))reach(p);
});

test('the three water decks connect by the ordinary controller through the air stores and computer spaces',t=>{
  for(const dt of [.016,.05,.071]){
    const tour=guidedWalk(w,'reservoirs'),places=new Set(),floors=new Set();
    let d=0,time=0;
    for(;time<510&&!tour.done&&!tour.error;time+=dt){
      const eye=w.camera.position.clone();
      tour.tick(dt);
      const distance=eye.distanceTo(w.camera.position);
      assert.ok(distance<12.6*dt,'camera cut at '+tour.step);
      d+=distance;places.add(w.place);floors.add(w.floor);
    }
    assert.equal(tour.error,'');
    assert.deepEqual([...floors],[4,25,35,36,33]);
    assert.ok(tour.done&&d>850&&d<855);
    for(const name of ['Central water gallery','Reservoir passage','Food warehouse 6','Lower water gallery',
      'Optical library 3','Processor control 3','Air reserve 5','Water gallery',annexLines[2].name])assert.ok(places.has(name),name);
    t.diagnostic(d.toFixed(2)+' m over '+time.toFixed(2)+' s at '+dt+' s steps');
  }
});
