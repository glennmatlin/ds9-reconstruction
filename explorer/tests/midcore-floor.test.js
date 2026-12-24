import assert from 'node:assert/strict';
import test from 'node:test';
import {deckGrid} from '../src/deck-grid.js';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {arc,locate,ringLevel} from '../src/ring-layout.js';
import {lane,midFloors,midLines,links,clinics,wards,lodgings} from '../src/midcore-plan.js';
import {stops,visitorRadius} from '../src/walk.js';
import {surveyServiceDeck} from './service-survey.js';

const geo=interior(),hull=station(),m=geo.network.midcore;
for(const door of geo.roomDoors)door.move(1);

test('fitted Mid-Core inventory keeps ward and support rooms separate from all 343 lodgings',()=>{
  assert.deepEqual(midFloors.map(f=>f.rooms.length),[72,55,72,72,72]);
  assert.equal(m.apartments.length,343);
  assert.equal(new Set(lodgings.map(p=>p.id)).size,343);
  assert.equal(m.cars.length,3);
  assert.equal(m.ward.beds,10);
  assert.equal(m.support.length,6);
  assert.deepEqual(wards.map(w=>w.number),[13,13]);
  assert.equal(clinics.length,6);
  for(const {id} of [...lodgings,...wards,...clinics])assert.ok(m.root.getObjectByName(id),id);
});

// On the transfer floor use the real Core flood but restrict the flat
// datum test to the new work. Raised loading galleries have their own tests.
function localSurvey(grid){
  return { *spans(){
    for(const [z,a,b] of grid.spans()){
      if(Math.abs(z)>780)continue;
      const limit=Math.floor(Math.sqrt(780**2-z**2));
      if(a<=limit&&b>=-limit)yield [z,Math.max(a,-limit),Math.min(b,limit)];
    }
  }};
}

for(const area of midFloors)test('Mid-Core '+area.number+' has 2 m clear headroom, support and connected rooms',t=>{
  const {level,y}=area,transfer=level===ringLevel;
  const grid=deckGrid(geo.walls[level],transfer?[104,0]:arc(midLines[0].theta,lane),visitorRadius);
  assert.equal(grid.leak,false);
  const visit=(p,name)=>assert.equal(grid.cells[grid.index(p)],2,name+' at '+p);
  const path=(site,plan)=>{
    for(const point of plan.path)visit(locate(site.pose,...point),site.id);
    for(const view of plan.views)visit(locate(site.pose,...view.point),view.name);
  };
  if(transfer){
    // The accessibility flood assumes all cars at this landing with the
    // doors held open. Check the same operating state in the real mesh.
    for(const car of geo.network.services)car.draw(car.line.stops[0].center,0,1);
    for(const theta of links)for(let r=lane;r<80;r+=.1)visit(arc(theta,r),'Crossover '+theta);
    for(const ward of wards)path(ward,m.ward);
  }
  for(const view of stops.slice(146,163))if(view.level===level)visit(view.point,view.name);
  for(const site of clinics.filter(p=>p.level===level))path(site,m.support[site.index]);
  for(const court of area.rooms)path(court,m.suite);
  for(const car of m.cars){
    const s=car.line.stops.find(p=>p.level===level);
    car.draw(s.center,s.index,1);
    for(const d of [-1.42,0,1.34])visit(locate(s,0,d),car.line.name);
  }
  const annex=geo.network.annex;
  if(level===25)for(const car of annex.cars)car.draw(car.line.stops[2].center,2,1);
  const sample=surveyServiceDeck(transfer?localSurvey(grid):grid,y,y+(transfer||level===25?9.48:3.59),geo.root,hull);
  const {checked,missingBed,missingRoof,low,vertical,examples}=sample;
  assert.ok(checked>200000);
  if(!transfer)assert.equal(checked,grid.pending.length);
  t.diagnostic(checked+' reachable points');
  assert.equal(missingBed+missingRoof+low+vertical.length,0,
    JSON.stringify({missingBed,missingRoof,low,examples,vertical:vertical.slice(0,3)}));
});
