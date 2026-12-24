import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,Group,Mesh,MeshBasicMaterial,PlaneGeometry,Vector3} from 'three';
import {columnAt,columnFloors,columnLines} from '../src/column-plan.js';
import {bypassLevel,bypassRoute} from '../src/column-bypass-plan.js';
import {crawlHeight} from '../src/crawl.js';
import {deckGrid} from '../src/deck-grid.js';
import {interior} from '../src/interior.js';
import {locate} from '../src/ring-layout.js';
import {bulkGallery,entry,staffMap} from '../src/service-plan.js';
import {buildStages} from '../src/station.js';
import {visitorRadius} from '../src/walk.js';
import {around,bodySurvey} from './column-survey.js';
import {surveyServiceDeck} from './service-survey.js';

// The 34.50 m gallery ring opens onto rooms out to R55.05 before their corner offsets.
const galleryLimit=56;
const shared=new Map([[18,12],[25,13],[32,16],[36,17]]);
let geometry,core;

function actual(){
  if(!geometry){
    geometry=interior();
    const {value}=buildStages().next();
    assert.equal(value.name,'Core');
    core=value.root;
  }
  return geometry;
}

function openOn(geo,level){
  const arrivals=[];
  for(const car of [...geo.network.column.cars,...geo.network.services]){
    const stop=car.line.stops.find(s=>s.level===level);
    const pose=stop??car.line.stops[0];
    car.draw(pose.center,pose.index,Number(!!stop));
    if(stop)arrivals.push({line:car.line,stop});
  }
  for(const door of geo.roomDoors)door.move(Number((door.level??0)===level));
  return arrivals;
}

function ownsPoint(area,x,z){
  if(area.bulk)return Math.hypot(x,z)<=bulkGallery.outer;
  if(area.gallery)return Math.hypot(x,z)<=galleryLimit;
  if(area.plant)return Math.hypot(x,z)<=19.5;
  return Math.abs(x)<=12.1&&Math.abs(z)<=10.1;
}

function focus(area,flood){
  const scoped=[];
  for(const [row,left,right] of flood.spans()){
    const z=row/10;
    const radius=area.gallery?galleryLimit:area.bulk?bulkGallery.outer:area.plant?19.5:0;
    if(radius?Math.abs(z)>radius:Math.abs(z)>10.1)continue;
    const edge=radius?Math.floor(10*Math.sqrt(radius*radius-z*z)+1e-7):121;
    const lo=Math.max(left,-edge),hi=Math.min(right,edge);
    if(lo<=hi)scoped.push([row,lo,hi]);
  }
  return scoped;
}

function joinArms(area,visit){
  if(!area.plant&&!area.gallery&&!area.bulk)return;
  const far=area.gallery?33.7:18.1;
  for(const s of [-1,1]){
    for(let i=120;i<=Math.round(far*10);i++){
      visit([s*i/10,0],(s<0?'west':'east')+' pressure passage');
    }
  }
}

function positions(room){
  return [...room.path,...(room.views??[]).map(view=>view.point)].map(p=>locate(room.pose,...p));
}

test('column inventory ties the original plants to the new levels and installs both lift banks',()=>{
  const geo=actual(),column=geo.network.column;
  assert.ok(column?.root,'Missing column structure');
  assert.equal(column.floors?.length,19);
  assert.equal(column.cars?.length,2);
  assert.deepEqual(columnFloors.map(a=>a.number),Array.from({length:19},(_,i)=>i+18));
  for(const area of columnFloors){
    assert.equal(columnAt(area.level),area);
    if(shared.has(area.number)){
      assert.equal(area.level,shared.get(area.number));
      assert.equal(area.y,area.plant.y);
    }else assert.ok(area.level>=283);
  }
  assert.equal(new Set(columnFloors.map(a=>a.level)).size,19);
  for(const [i,line] of columnLines.entries()){
    const car=column.cars.find(c=>c.line.id===line.id);
    assert.ok(car);
    assert.equal(line.kind,'column');
    assert.equal(car.landings.length,i?19:17);
    assert.deepEqual(line.stops.map(s=>s.name),columnFloors.slice(0,i?19:17).map(a=>'Level '+a.number));
    for(const stop of line.stops){
      assert.ok(Math.abs(stop.center.x-(i?4.10:-4.10))<1e-7);
      assert.ok(Math.abs(stop.center.z+3.63)<1e-7);
    }
  }
});

for(const area of columnFloors){
  test('Level '+area.number+' column, rooms and links retain floor and standing volume',t=>{
    const geo=actual(),g=geo.network.column;
    const record=g.floors.find(f=>f.area.level===area.level);
    assert.ok(record?.floor,'Missing floor assembly');
    assert.equal(record.rooms?.length,area.gallery?14:2,'Missing rooms on the assembled floor');
    assert.equal(new Set(record.rooms.map(room=>room.id)).size,record.rooms.length);
    const arrivals=openOn(geo,area.level);
    const newArrival=arrivals.find(({line})=>line.kind==='column');
    assert.ok(newArrival);
    const walls=geo.walls[area.level];
    assert.ok(walls?.length,'Missing navigation walls');
    const complete=deckGrid(walls,locate(newArrival.stop,0,1.40),visitorRadius);
    assert.equal(complete.leak,false,'Navigation opening leaks outside the structure');
    const visit=(p,name)=>assert.equal(complete.cells[complete.index(p)],2,name+' is unreachable at '+p);
    for(const {line,stop} of arrivals){
      for(const d of [-1.42,0,1.4])visit(locate(stop,0,d),line.name+' at d='+d);
    }
    for(const room of record.rooms){
      assert.ok(Array.isArray(room.path)&&room.path.length>0,room.id+' lacks a walkable path');
      for(const p of positions(room)){
        assert.ok(ownsPoint(area,...p),room.id+' is outside its checked floor region at '+p);
        visit(p,room.id);
      }
    }
    if(area.plant){
      visit(staffMap(area.plant).start,area.plant.title);
      visit(locate(entry(area.plant),0,-1.42),area.plant.title+' original lift cabin');
    }
    if(area.level===bypassLevel)for(const point of bypassRoute)visit(point,'Maintenance bypass');
    joinArms(area,visit);
    const scoped=focus(area,complete);
    const count=scoped.reduce((sum,[,a,b])=>sum+b-a+1,0);
    assert.ok(count>1000,'Survey has too few reachable floor samples');
    if(!area.plant)assert.equal(count,complete.pending.length,'Reachable floor escaped its planned envelope');
    const ext=area.gallery?galleryLimit:area.bulk?bulkGallery.outer:area.plant?19.5:12.15;
    const top=area.plant?area.plant.top:area.bulk?bulkGallery.top:area.y+(area.gallery?4.05:3.87);
    const limit=new Box3(new Vector3(-ext-.35,area.y-.18,-ext-.35),new Vector3(ext+.35,top+.001,ext+.35));
    const inside=around(geo.root,limit),outside=around(core,limit);
    const heightAt=area.level===bypassLevel?point=>{
      const height=crawlHeight(area.level,point);
      return height<2.05?height:undefined;
    }:undefined;
    const datum=surveyServiceDeck({spans:()=>scoped},area.y,top,inside,outside,heightAt);
    const hits=bodySurvey(scoped,area.y,visitorRadius,[inside,outside],heightAt);
    assert.equal(datum.checked,count);
    const {missingBed,missingRoof,low,examples,vertical}=datum;
    assert.equal(missingBed+missingRoof+low+vertical.length+hits.length,0,JSON.stringify({
      checked:count,missingBed,missingRoof,low,examples,vertical:vertical.slice(0,4),
      intrusions:hits.length,firstIntrusions:hits.slice(0,6)
    }));
    t.diagnostic(count+' reachable samples with measured support and '+
      (heightAt?'posture-adjusted clearance':'full standing clearance'));
  });
}

test('column survey catches a thin face within the shoulder radius and a low off-axis beam',()=>{
  const root=new Group(),mat=new MeshBasicMaterial();
  const wall=new Mesh(new PlaneGeometry(.07,.88),mat);
  wall.rotation.y=Math.PI/2;
  wall.position.set(.15,1.24,.19);
  wall.name='Panel outside the central ray';
  root.add(wall);
  const low=new Mesh(new PlaneGeometry(.025,.042),mat);
  low.rotation.x=-Math.PI/2;low.position.set(-.17,2.041,.09);
  low.name='Low beam outside the central ray';
  root.add(low);
  const high=low.clone();
  high.name='Beam above the head';high.position.y=2.060;
  root.add(high);
  const far=wall.clone();
  far.name='Panel outside the body';far.position.x=.25;
  root.add(far);
  root.updateWorldMatrix(true,true);
  const touched=bodySurvey([[0,0,0]],0,visitorRadius,[root]).map(hit=>hit.surface);
  assert.deepEqual(touched,[wall.name,low.name]);
  const crouched=bodySurvey([[0,0,0]],0,visitorRadius,[root],()=>1.22).map(hit=>hit.surface);
  assert.deepEqual(crouched,[wall.name]);
});
