import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {arrivalLine,arrivalPath,arrivalRun,entry,towardCore} from '../src/arrival-plan.js';
import {interior} from '../src/interior.js';
import {deck,locate,relative,ringLevel} from '../src/ring-layout.js';
import {station} from '../src/station.js';
import {spawn} from '../src/stage.js';
import {advanceTrip,frame} from '../src/transport.js';
import {stops,walker} from '../src/walk.js';
import {cabin,origin,scan,shown,track} from './shaft-sweep.js';

const model=station(),geo=interior(),car=geo.network.arrival;
const idle=new Set();
const dt=.062,eps=1e-5;

function near(a,b,tolerance=eps){
  assert.ok(Math.abs(a-b)<tolerance,a+' != '+b);
}

test('the entire closed Arrival car clears the complete 45.54 m vertical sweep',t=>{
  assert.equal(car.line,arrivalLine);
  assert.equal(car.line.name,'Arrival lift');
  const [upper,lower]=car.line.stops;
  assert.deepEqual([upper.level,lower.level],[0,ringLevel]);
  near(upper.center.y+deck,46.10);
  near(lower.center.y+deck,.56);
  near(Math.hypot(upper.center.x,upper.center.z),112.82);
  near(Math.hypot(upper.world.x,upper.world.z),111.4);
  const [,d]=relative({x:0,z:0,angle:frame.angle},[upper.world.x,upper.world.z]);
  near(upper.z,d-frame.radius);

  const body=cabin(car),legs=car.line.route(0,1,true).legs;
  const reverse=car.line.route(1,0,true).legs;
  assert.equal(legs.length,1);
  assert.equal(reverse.length,1);
  const [leg]=legs;
  near(leg.length,45.54);
  assert.deepEqual([leg.start,leg.end],[upper.center,lower.center]);
  assert.deepEqual([reverse[0].start,reverse[0].end],[leg.end,leg.start]);
  assert.deepEqual([leg.start.x,leg.start.z,leg.start.angle],[leg.end.x,leg.end.z,leg.end.angle]);
  const trackLeg={...leg,id:'Arrival'};
  const envelope=track(trackLeg,body,0,1);
  const midpoint=advanceTrip({t:0,legs,total:leg.length},leg.duration/2);
  assert.ok(origin(midpoint).distanceTo(envelope.pose)<eps);
  near(midpoint.angle,envelope.yaw);

  const outside=scan(model,car,[envelope]),inside=scan(geo.root,car,[envelope]);
  assert.ok(inside.checked>30,'the sweep must reach actual shaft and landing geometry');
  const hits=[...outside.hits,...inside.hits];
  assert.equal(hits.length,0,hits.map(hit=>JSON.stringify(hit)).join('\n'));
  t.diagnostic('Closed car '+JSON.stringify([shown(body.full.min),shown(body.full.max)])+
    ', '+outside.checked+' exterior and '+inside.checked+' interior nearby triangles');
});

test('all sampled shaft levels stay inside the actual pressure shell',t=>{
  const shell=model.getObjectByName('Promenade and upper core');
  assert.ok(shell);
  const ray=new Raycaster();
  const {world}=car.line.stops[0];
  const dir=new Vector3(-Math.sin(world.angle),0,-Math.cos(world.angle));
  shell.updateWorldMatrix(true,true);
  let clearance=Infinity;
  for(let y=deck-.14;y<=49.35;y+=.62)for(const u of [-1.48,0,1.48]){
    const [x,z]=locate(world,u,-3.134);
    ray.set(new Vector3(x,y,z),dir);
    ray.near=.002;ray.far=40;
    const hit=ray.intersectObject(shell)[0];
    assert.ok(hit&&hit.distance>.45,'pressure shell margin at '+[x,y,z]+' is '+hit?.distance);
    clearance=Math.min(clearance,hit.distance);
  }
  const [x,z]=locate(world,0,-3.134);
  ray.set(new Vector3(x,49.62,z),new Vector3(0,1,0));
  const roof=ray.intersectObject(shell)[0];
  assert.ok(roof&&roof.distance>.45,'the closed station roof covers the shaft');
  t.diagnostic('Minimum radial skin margin '+clearance.toFixed(3)+' m, roof margin '+roof.distance.toFixed(3)+' m');
});

function jump(w,point,level,yaw){
  stops.push({name:'Arrival test approach',point,level,yaw});
  try{w.jump(stops.length-1);}finally{stops.pop();}
}

function walk(w,path){
  for(const point of path){
    const gap=()=>Math.hypot(point[0]-w.point[0],point[1]-w.point[1]);
    const steps=Math.ceil(gap()/(dt*1.35))+12;
    for(let i=0;i<steps&&gap()>.007;i++)w.update(idle,dt,point);
    assert.ok(gap()<.008,w.place+' blocks '+point+' from '+w.point);
  }
}

function wait(w,goal){
  for(let i=0;i<620&&!goal();i++)w.update(idle,dt);
  assert.ok(goal(),'a lift transfer stalled with '+w.context()+' on level '+w.floor);
}

test('the real Arrival controls connect the west airlock and lower Core circuit in both directions',()=>{
  const w=walker(geo,model),[upper]=car.line.stops;
  const berth=()=>w.context()==='Enter turbolift';
  jump(w,spawn,0,upper.angle);
  walk(w,arrivalPath);
  assert.equal(w.context(),'Call arrival lift');
  w.use();wait(w,berth);
  walk(w,[entry(-1.11)]);
  assert.equal(w.context(),'Ride to Core circuit');
  w.use();wait(w,()=>w.floor===ringLevel&&!w.moving);
  near(w.camera.position.y,deck+1.64,.002);
  walk(w,[towardCore(1.57),towardCore(arrivalRun+2.3)]);
  assert.equal(w.floor,ringLevel);
  walk(w,[towardCore(1.57),towardCore(-1.11)]);
  assert.equal(w.context(),'Ride to Promenade');
  w.use();wait(w,()=>w.floor===0&&!w.moving);
  near(w.camera.position.y,frame.deck+1.64,.002);
  walk(w,[...arrivalPath.toReversed(),spawn]);
  assert.equal(w.floor,0);
});
