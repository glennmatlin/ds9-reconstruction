import assert from 'node:assert/strict';
import test from 'node:test';
import {interior} from '../src/interior.js';
import {Matrix4,Vector3} from 'three';
import {buildPylons} from '../src/pylons.js';
import {materials,station} from '../src/station.js';
import {floorGrid} from '../src/map.js';
import {locate} from '../src/ring-layout.js';
import {bladeFloors,bladePoint,bladeStacks,passageZ} from '../src/blade-plan.js';
import {bladeStarts,bladeDirectory} from '../src/blade-stops.js';
import {surveyServiceDeck} from './service-survey.js';

const geo=interior(),hull=station();
const {decks,cars}=geo.network.blades;
test('each pylon has a terminal and 41 working decks with one crew and one cargo room per deck',()=>{
  assert.equal(bladeStacks.length,6);
  assert.equal(bladeFloors.length,246);
  assert.equal(decks.length,246);
  assert.equal(cars.length,12);
  assert.equal(new Set(bladeDirectory.map(s=>s.name)).size,492);
  assert.equal(bladeStarts.length,24);
  for(const {tip,decks} of bladeStacks){
    assert.equal(decks.length+1,42);
    const all=[...decks.map(a=>a.y),tip.world.y+.56];
    for(const [i,y] of all.entries())if(i)assert.ok(Math.abs(y-all[i-1]-tip.sign*10.4)<.0001);
  }
  for(const {rooms} of decks){
    assert.ok(rooms[0].fittings.airPose);
    for(const {unit} of rooms)for(const obj of unit.children){
      if(!obj.geometry.boundingBox)obj.geometry.computeBoundingBox();
      const {min,max}=obj.geometry.boundingBox;
      assert.ok([...min,...max].every(Number.isFinite),unit.name);
    }
  }
});

test('the sensor beds and embedded mounts stay outside every room in their height range',t=>{
  const blade=buildPylons(materials()).getObjectByName('Upper docking pylon 1');
  let nearest=Infinity,low=Infinity,high=-Infinity;
  for(const part of blade.children.filter(o=>o.name.startsWith('Sensor pallet '))){
    const p=part.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      nearest=Math.min(nearest,Math.abs(p.getZ(i)));
      low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));
    }
  }
  assert.ok(nearest>16.5&&low<254&&high>449);
  geo.root.updateWorldMatrix(true,true);
  const v=new Vector3();
  let extent=0,covered=0;
  for(const {floor,area} of decks){
    // Use the entire floor if any part could reach the pallet elevations.
    const transform=new Matrix4().makeRotationY(-area.tip.axis.angle);
    let bottom=Infinity,top=-Infinity,width=0;
    floor.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position,m=transform.clone().multiply(o.matrixWorld);
      for(let j=0;j<p.count;j++){
        v.fromBufferAttribute(p,j).applyMatrix4(m);
        bottom=Math.min(bottom,v.y*area.tip.sign);top=Math.max(top,v.y*area.tip.sign);
        width=Math.max(width,Math.abs(v.z));
      }
    });
    if(top<low||bottom>high)continue;
    covered++;
    extent=Math.max(extent,width);
    assert.ok(nearest-width>.85,area.id+' clearance '+(nearest-width));
  }
  assert.ok(covered>=114);
  t.diagnostic(covered+' decks under the pallets, minimum separation at least '+(nearest-extent).toFixed(3)+' m');
});

test('all paired pylon rooms, transverse passages and working lift sills have a deck, overhead and clear standing room',t=>{
  let checked=0;
  const totals=new Map();
  for(const {area,floor,rooms} of decks){
    const {level,n,y,id}=area;
    assert.ok(floor.visible);
    const grid=floorGrid(level,geo.walls[level]);
    assert.equal(grid.leak,false,id);
    const free=p=>assert.equal(grid.cells[grid.index(p)],2,id+' at '+p);
    for(const {room,fittings} of rooms){
      for(const p of fittings.path)free(locate(room.pose,...p));
      for(const v of fittings.views)free(locate(room.pose,...v.point));
    }
    for(let z=passageZ[0]-1.82;z<=passageZ[1]+1.69;z+=.1)free(bladePoint(area,area.bridge,z));
    for(const car of cars.filter(c=>c.line.tip===area.tip)){
      const s=car.line.stops[n];
      car.draw(s.center,n,1);
      for(const d of [-1.42,0,1.02,2.56])free(locate(s,0,d));
    }
    const sample=surveyServiceDeck(grid,y,y+4.24,geo.root,hull);
    const {missingBed,missingRoof,low,vertical,examples}=sample;
    assert.equal(sample.checked,grid.pending.length);
    assert.ok(sample.checked>24500);
    assert.equal(missingBed+missingRoof+low+vertical.length,0,
      id+' '+JSON.stringify({missingBed,missingRoof,low,examples,vertical:vertical.slice(0,2)}));
    totals.set(area.tip.name,(totals.get(area.tip.name)??0)+sample.checked);
    checked+=sample.checked;
  }
  for(const [name,count] of totals)t.diagnostic(name+' '+count+' positions');
  t.diagnostic(checked+' reachable positions on the intermediate decks');
});
