import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {station} from '../src/station.js';
import {floorGrid} from '../src/map.js';
import {locate,arc} from '../src/ring-layout.js';
import {supplyDecks,supplyDoors,supplyStarts,distributionRadius} from '../src/supply-plan.js';
import {rescueAt,rescueY,rescueBanks} from '../src/rescue-plan.js';
import {surveyServiceDeck} from './service-survey.js';

const geo=interior(),hull=station(),fit=geo.network.supplies;
for(const door of geo.roomDoors)door.move(1);
for(const area of supplyDecks)test('Supply Level '+area.number+' is connected and has deck, roof and two metres of clearance',t=>{
  const {level,y}=area;
  const grid=floorGrid(level,geo.walls[level]);
  assert.equal(grid.leak,false);
  const visit=(p,name)=>assert.equal(grid.cells[grid.index(p)],2,name+' at '+p);
  for(const view of supplyStarts)if(view.level===level)visit(view.point,view.name);
  for(const {site,kit} of fit.rooms)if(site.level===level){
    for(const p of kit.path)visit(locate(site.pose,...p),site.id);
    for(const p of kit.views)visit(locate(site.pose,...p.point),site.id);
  }
  const cars=level===33?[...fit.cars,...geo.network.annex.cars]:fit.cars;
  for(const car of cars){
    const s=car.line.stops.find(c=>c.level===level);
    car.draw(s.center,s.index,1);
    for(const d of [-1.42,0,1.34])visit(locate(s,0,d),car.line.name);
  }
  for(let i=0;i<3600;i++)visit(arc(i/10,distributionRadius),'Supply corridor');
  if(area.height){
    for(const door of supplyDoors)for(let d=-24;d<=38;d++)visit(locate(door.pose,0,d/10),'Tank access');
    for(const r of [area.inside+2,level===33?75.79:75.49,...(level===34?[63.22]:[])]){
      for(let i=0;i<3600;i++)visit(arc(i/10,r),'Gallery aisle');
    }
  }
  const top=y+(area.height??3.69)+.17;
  let datum;
  const bank=rescueBanks.find(b=>b.kind==='upper'&&b.level===level);
  const base=bank?Math.min(bank.entryY,bank.boardY):y;
  if(bank){
    const riseAt=(x,z)=>{
      const visit=rescueAt(level,[x,z]);
      return (visit?rescueY(visit,true):bank.entryY)-base;
    };
    datum={maxRise:Math.abs(bank.boardY-bank.entryY),riseAt};
  }
  const {checked,missingBed,missingRoof,low,vertical,examples}=surveyServiceDeck(grid,base,top,geo.root,hull,undefined,datum);
  assert.equal(checked,grid.pending.length);
  assert.ok(checked>200000);
  t.diagnostic(checked+' reachable points');
  assert.equal(missingBed+missingRoof+low+vertical.length,0,
    JSON.stringify({missingBed,missingRoof,low,examples,vertical:vertical.slice(0,3)}));
});
