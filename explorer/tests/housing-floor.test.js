import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';
import {crawlHeight} from '../src/crawl.js';
import {clinics} from '../src/midcore-plan.js';
import {deckGrid} from '../src/deck-grid.js';
import {interior} from '../src/interior.js';
import {floors,panes,housingLines,pads,planIndex} from '../src/housing-plan.js';
import {locate,arc,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {throat,trunkAxes,trunkDatum,trunkFor,trunkPoint} from '../src/trunk-plan.js';
import {stops,visitorRadius} from '../src/walk.js';
import {rescueAt,rescueY,rescueBanks} from '../src/rescue-plan.js';
import {surveyServiceDeck} from './service-survey.js';

const geo=interior(),hull=station();
const h=geo.network.housing;
for(const door of geo.roomDoors)door.move(1);

test('Habitat inventory includes the original apartments and the 60 degree transporter rotation in opposed pairs',()=>{
  const homes=h.apartments.map(({room})=>room);
  assert.equal(homes.length+2,683);
  assert.equal(homes.filter(a=>a.large).length+1,452);
  assert.equal(homes.filter(a=>!a.large).length+1,231);
  assert.equal(new Set(homes.map(p=>p.id)).size,681);
  assert.equal(panes.length+8,2272);
  assert.equal(h.cars.length,6);
  assert.deepEqual(pads.map(p=>p.number),[12,12,13,13,14,14]);
  for(const i of [0,2,4]){
    assert.equal(pads[i+1].theta-pads[i].theta,180);
    if(i>0)assert.equal(pads[i].theta-pads[i-2].theta,60);
  }
});

test('service deck survey separates sloped floor datum from the posture clearance',()=>{
  const room=new Group(),hull=new Group(),m=new MeshBasicMaterial();
  const floor={spans:()=>[[0,-4,4]]};
  const riseAt=x=>.10+.2*x;
  for(const offset of [0,1.60]){
    const plane=new Mesh(new PlaneGeometry(1.12,.25),m);
    plane.rotation.set(-Math.PI/2,0,Math.atan(.2),'ZXY');
    plane.position.y=.10+offset;
    room.add(plane);
  }
  const intrusion=new Mesh(new BoxGeometry(.04,.03,.06),m);
  intrusion.position.set(.4,riseAt(.4)+1.19,0);
  hull.add(intrusion);
  const vertical=new Mesh(new PlaneGeometry(.06,.25),m);
  vertical.name='Raised vertical surface between samples';
  vertical.rotation.y=Math.PI/2;
  vertical.position.set(.23,riseAt(.2)+1.41,0);
  hull.add(vertical);
  const datum={riseAt,maxRise:.18};
  const mixed=surveyServiceDeck(floor,0,3,room,hull,([x])=>x>-.35?1.22:undefined,datum);
  assert.equal(mixed.checked,9);
  assert.equal(mixed.missingBed,0);
  assert.equal(mixed.missingRoof,0);
  assert.equal(mixed.low,2);
  assert.equal(mixed.vertical.length,0);
  const standing=surveyServiceDeck(floor,0,3,room,hull,undefined,datum);
  assert.equal(standing.low,9);
  assert.match(standing.vertical[0]?.surface??'',/Raised vertical surface between samples/);
  assert.ok(surveyServiceDeck(floor,0,3,room,hull,()=>1.22).missingBed>0);
});

for(const area of floors)test('Habitat '+area.number+' reaches all rooms, transporters and lift thresholds',t=>{
  const {level,plots}=area;
  assert.equal(plots.filter(p=>p.large).length+Number(level===ringLevel),area.large);
  assert.equal(plots.filter(p=>!p.large).length+Number(level===ringLevel),area.small);
  const grid=deckGrid(geo.walls[level],arc(housingLines[0].theta),visitorRadius);
  assert.equal(grid.leak,false);
  const visit=(p,name)=>assert.equal(grid.cells[grid.index(p)],2,name+' at '+p);
  for(const stop of stops.slice(119,146))if(stop.level===level)visit(stop.point,stop.name);
  for(const car of h.cars){
    const stop=car.line.stops.find(s=>s.level===level);
    car.draw(stop.center,stop.index,1);
    for(const d of [-1.42,0,1.34])visit(locate(stop,0,d),car.line.name);
  }
  for(const room of plots){
    for(const point of h.plans[planIndex(room)].path)visit(locate(room.pose,...point),room.id);
    visit(locate(room.pose,0,-2.4),room.id+' directory entry');
  }
  for(const pad of pads.filter(p=>p.level===level)){
    for(const point of h.pad.path)visit(locate(pad.pose,...point),pad.id);
  }
  for(const site of clinics.filter(s=>s.level===level&&s.index>=3)){
    for(const point of geo.network.midcore.support[site.index].path)visit(locate(site.pose,...point),site.id);
  }
  for(const court of area.inner)visit(locate(court.pose,0,9),'Inner gallery');
  t.diagnostic(grid.pending.length+' reachable points');
  // The transfer-deck survey accounts for raised loading galleries.
  if(level===ringLevel)return;
  const trunk=trunkFor(level);
  let heightAt,datum;
  if(trunk){
    const crawlRadius=(throat-1.71)**2;
    heightAt=point=>{
      const [x,z]=point;
      if(x*x+z*z<crawlRadius)return;
      const height=crawlHeight(level,point);
      return height<2.05?height:undefined;
    };
    const maxRise=trunk.loopY-trunk.y;
    if(maxRise){
      const riseAt=(x,z)=>{
        const r2=x*x+z*z;
        if(r2<=318**2)return 0;
        if(r2>=348**2)return maxRise;
        return trunkDatum(trunk,Math.sqrt(r2))-trunk.y;
      };
      datum={riseAt,maxRise};
    }
    for(const theta of trunkAxes){
      for(const r of [throat-1.30,throat,throat+.50,333,trunk.r])visit(trunkPoint(theta,r),'Access trunk '+theta);
      assert.equal(crawlHeight(level,trunkPoint(theta,throat-2.4)),2.05);
      assert.equal(crawlHeight(level,trunkPoint(theta,throat+.50)),1.22);
    }
    visit(arc(60,trunk.r),'Underfloor service ring between spokes');
    t.diagnostic('Includes all accessible tunnel, ramp and service ring samples');
  }
  const bank=rescueBanks.find(b=>b.kind==='habitat'&&b.level===level);
  const base=bank?Math.min(bank.entryY,bank.boardY):area.y;
  if(bank){
    const riseAt=(x,z)=>{
      const visit=rescueAt(level,[x,z]);
      return (visit?rescueY(visit,true):bank.entryY)-base;
    };
    datum={maxRise:Math.abs(bank.boardY-bank.entryY),riseAt};
  }
  const check=surveyServiceDeck(grid,base,area.y+3.59,geo.root,hull,heightAt,datum);
  assert.equal(check.checked,grid.pending.length);
  const {missingBed,missingRoof,low,examples,vertical}=check;
  assert.equal(missingBed+missingRoof+low+vertical.length,0,
    JSON.stringify({missingBed,missingRoof,low,examples,vertical:vertical.slice(0,2)}));
});
