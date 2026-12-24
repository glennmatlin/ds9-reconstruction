import assert from 'node:assert/strict';
import test from 'node:test';
import {PerspectiveCamera,Raycaster,Vector3} from 'three';
import {assembledStation} from '../src/assembled-station.js';
import {elevation} from '../src/elevations.js';
import {flight} from '../src/flight.js';
import {flightSpace} from '../src/flight-space.js';
import {ascent,coverName,landings} from '../src/hangar-layout.js';
import {interior} from '../src/interior.js';
import {slideRoof} from '../src/launch-roof.js';
import {placeDecks} from '../src/place-decks.js';
import {deck,locate} from '../src/ring-layout.js';
import {pilot,sill} from '../src/runabout.js';
import {cabin,scan,shown,track} from './shaft-sweep.js';

const v=(x=0,y=0,z=0)=>new Vector3(x,y,z);
const up=v(0,1,0);
let outside,inside;
const shell=()=>outside??=assembledStation();
const rooms=()=>inside??=placeDecks(interior());
const liftY=(car,p)=>p.y+(car.rise?.(p)??0);
const near=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,a+' != '+b);

function allCars(network){
  return [
    network.express,...network.pylons,...network.housing.cars,network.arrival,
    ...network.services,...network.midcore.cars,network.upper.car,...network.delivery.cars,
    ...network.supplies.cars,...network.annex.cars,...network.column.cars,...network.blades.cars,
  ];
}

test('every published cabin and its portal share the same physical sill',t=>{
  const errors=[];
  let count=0;
  for(const car of allCars(rooms().network)){
    const {stops}=car.line;
    for(const stop of stops){
      car.draw(stop.center,stop.index,0);
      const body=car.body.getWorldPosition(v());
      const shutter=car.landings[stop.index].doors[0];
      const portal=shutter.parent.getWorldPosition(v());
      const closed=shutter.getWorldPosition(v());
      const expected=liftY(car,stop.center)+deck;
      count++;
      if(Math.max(Math.abs(body.y-portal.y),Math.abs(body.y-closed.y),Math.abs(body.y-expected))>.002){
        errors.push({line:car.line.name,stop:stop.name,portal:shown(portal),body:shown(body),
          expected:+expected.toFixed(4)});
      }
    }
    car.draw(stops[0].center,0,0);
  }
  assert.equal(count,649);
  t.diagnostic(count+' physical cabin and portal heights');
  assert.equal(errors.length,0,JSON.stringify(errors.slice(0,10)));
});

const along=(leg,u)=>leg.sample?.(u)??Object.fromEntries(['x','y','z','angle'].map(key=>
  [key,leg.start[key]+(leg.end[key]-leg.start[key])*u]));

function corridorTracks(car,dests){
  const body=cabin(car),paths=[];
  for(const dest of dests){
    const {line}=car,forward=line.route(0,dest,true).legs;
    const reverse=line.route(dest,0,true).legs.toReversed();
    assert.equal(reverse.length,forward.length,line.name);
    for(const [i,leg] of forward.entries()){
      const back=reverse[i];
      assert.ok(Math.abs(leg.length-back.length)<.06,line.name+' return length');
      const count=Math.max(1,Math.ceil(leg.length/.84));
      let previous,limit;
      for(let sample=0;sample<=count;sample++){
        const u=sample/count,raw=along(leg,u),reversed=along(back,1-u);
        const y=liftY(car,raw),point={...raw,y};
        const offset=y-raw.y;
        assert.ok([point.x,point.y,point.z,point.angle].every(Number.isFinite),line.name);
        assert.ok(v(point.x,point.y,point.z).distanceTo(v(reversed.x,liftY(car,reversed),reversed.z))<.018,
          line.name+' differs when reversed at '+JSON.stringify(point));
        if(previous){
          const run=Math.hypot(raw.x-previous.x,raw.z-previous.z);
          assert.ok(Math.abs(offset-limit)<.18*run+.006,line.name+' has a grade jump at '+JSON.stringify(point));
          const slice={id:car.line.name+' to '+dest+' / leg '+(i+1),start:previous,end:point};
          paths.push(track(slice,body,0,1));
        }
        previous=point;limit=offset;
      }
    }
  }
  return paths;
}

test('both directions of each passenger lead keep the graded hull and shafts clear',async t=>{
  const {network,root}=rooms(),hull=shell();
  const branches=[[network.express,[1,2,3]],...network.pylons.map(car=>[car,[1,2]])];
  for(const [car,dests] of branches)await t.test(car.line.name,c=>{
    const paths=corridorTracks(car,dests);
    const exterior=scan(hull,car,paths),interior=scan(root,car,paths);
    c.diagnostic(paths.length+' short intervals, '+exterior.checked+' exterior and '+interior.checked+' interior triangles');
    const errors=[...exterior.hits,...interior.hits];
    assert.equal(errors.length,0,JSON.stringify(errors.slice(0,8)));
  });
});

test('the three raised roof shafts open and their ships launch and dock on the placed shell',async t=>{
  const model=shell(),{network:{launch}}=rooms();
  const ray=new Raycaster(undefined,up,0,125),keys=new Set();
  const moving=launch.fleet.map(({station})=>station.letter);
  assert.deepEqual(moving,['A','B','D']);
  for(const station of landings){
    const roof=model.getObjectByName(coverName(station.letter));
    if(moving.includes(station.letter))assert.ok(roof,station.letter+' movable covers');
  }
  for(const rig of launch.fleet)await t.test(rig.station.letter,()=>{
    const {station,body,platform}=rig,{pose,letter}=station;
    const roof=model.getObjectByName(coverName(letter));
    const origin=(u,d,y)=>{const [x,z]=locate(pose,u,d);return v(x,y,z);};
    slideRoof(roof,0);model.updateMatrixWorld(true);
    ray.set(origin(0,0,deck+elevation.habitat+.18),up);
    assert.ok(ray.intersectObject(roof).length,letter+' closed roof');
    slideRoof(roof,1);model.updateMatrixWorld(true);
    for(const u of [-14.966,0,14.966])for(const d of [-10.87,0,10.87]){
      ray.set(origin(u,d,deck+elevation.habitat+.18),up);
      const obstruction=ray.intersectObject(model)[0];
      assert.equal(obstruction,undefined,letter+' open shaft at '+[u,d]+' hits '+obstruction?.object.name);
    }
    slideRoof(roof,0);model.updateMatrixWorld(true);
    const ship=flight(launch,model),camera=new PerspectiveCamera(68,16/9);
    camera.position.copy(body.localToWorld(v(-.85,1.64,-7.37)));
    camera.lookAt(body.localToWorld(v(...pilot)));
    ship.enter(camera,rig);
    for(let i=0;i<50&&ship.phase!=='ready';i++){ship.update(keys,1/30);ship.sync(camera);}
    assert.equal(ship.phase,'ready');
    near(ship.position.y,deck+elevation.habitat);
    near(camera.position.distanceTo(body.localToWorld(v(...pilot))),0);
    const collision=flightSpace(model,station);
    ship.use(2);
    const phases=new Set();
    for(let i=0;i<2400&&ship.phase!=='ready';i++){
      const eye=camera.position.clone();
      ship.update(keys,1/30);ship.sync(camera);
      phases.add(ship.phase);
      assert.ok(camera.position.distanceTo(eye)<11.5,letter+' camera snapped at '+shown(ship.position));
      near(body.getWorldPosition(v()).distanceTo(ship.position),0);
      if(ship.position.y<deck+elevation.habitat+ascent-.002)
        near(platform.getWorldPosition(v()).y+sill,ship.position.y);
      if(i%20===0&&ship.position.y>42+elevation.habitat)
        assert.ok(collision.clear(ship.position),letter+' hull collision at '+shown(ship.position));
    }
    assert.deepEqual([...phases],['depart','circuit','dock','ready'],letter);
    near(ship.position.y,deck+elevation.habitat);
  });
});
