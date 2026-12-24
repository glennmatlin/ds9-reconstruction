import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {buildCore} from '../src/core.js';
import {chamber,bulkTank,surgeTank} from '../src/engineering-equipment.js';
import {interior} from '../src/interior.js';
import {processor} from '../src/processor.js';
import {deck,locate} from '../src/ring-layout.js';
import {midLines} from '../src/midcore-plan.js';
import {housingLines} from '../src/housing-plan.js';
import {serviceLines} from '../src/service-plan.js';
import {crownLine} from '../src/upper-plan.js';
import {materials,station} from '../src/station.js';

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const axes = ['x','y','z'];
const tolerance = 0.00005;
const half = 1.425;
const bottom = -0.16;
const top = 2.66;
const inset = 1.42;
const box = new T.Box3(V(-half,bottom,-half),V(half,top,half));
const shown = p => p.toArray().map(v=>+v.toFixed(4));
const poseOrigin = pose => V(pose.x,pose.y+deck,pose.z);
const same = (a,b) => a.distanceTo(b)<1e-7;

function itinerary(line) {
  const yaw = line.stops[0].center.angle;
  const toCabinAxes = new T.Matrix4().makeRotationY(-yaw);
  const toWorld = toCabinAxes.clone().invert();
  const stops = line.stops.map(stop=>poseOrigin(stop.center).applyMatrix4(toCabinAxes));
  const seen = new Map();
  let routes = 0;
  const n=line.kind==='housing'?5:4;
  assert.equal(line.stops.length,n);
  for(const [from,choices] of line.choices.entries()){
    assert.deepEqual([...choices].sort(),Array.from({length:n},(_,i)=>i).filter(i=>i!==from));
    for(const to of choices){
      const trip = line.route(from,to,true);
      assert.ok(trip.legs.length);
      assert.equal(trip.rider,true);
      assert.equal(trip.to,to);
      routes++;
      let previous = stops[from];
      for(const [index,leg] of trip.legs.entries()){
        assert.equal(leg.sample,undefined,'A curved leg needs a different swept-envelope method');
        for(const pose of [leg.start,leg.end]){
          assert.ok(Math.abs(Math.sin(pose.angle-yaw))<1e-8&&Math.cos(pose.angle-yaw)>0,
            'Rotating a cabin cannot be tested as an axis-aligned translation');
        }
        const a=poseOrigin(leg.start).applyMatrix4(toCabinAxes);
        const b=poseOrigin(leg.end).applyMatrix4(toCabinAxes);
        assert.ok(same(a,previous),'A cabin cannot jump between route legs');
        previous=b;
        const changed=axes.filter(k=>Math.abs(a[k]-b[k])>1e-7);
        assert.equal(changed.length,1,'Direct translation must follow a cabin axis');
        assert.ok(Math.abs(leg.length-a.distanceTo(b))<1e-7&&leg.duration>0);
        const localMin=a.clone().min(b),localMax=a.clone().max(b);
        const identity=[...shown(localMin),...shown(localMax)].join(',');
        if(seen.has(identity))continue;
        const bound=new T.Box3(localMin.clone().add(box.min),localMax.clone().add(box.max));
        const trimmed=bound.clone();
        trimmed.max.z-=half-inset+tolerance;
        seen.set(identity,{name:line.stops[from].name+' → '+line.stops[to].name+' / '+(index+1),
          bound,trimmed,axis:changed[0],a,b});
      }
      assert.ok(same(previous,stops[to]),'The final cabin floor must reach the advertised stop');
    }
  }
  assert.equal(routes,n*(n-1));
  const sweeps=[...seen.values()];
  // Straight motion at fixed yaw on a cabin axis gives exactly this swept
  // rectangular prism. Intersections need no temporal or distance sampling.
  return {line,toCabinAxes,toWorld,stops,sweeps};
}

function objectName(mesh,root) {
  const strings=[];
  for(let item=mesh;item&&item!==root;item=item.parent){
    if(item.name)strings.unshift(item.name);
  }
  return strings.join(' / ');
}

function inGroup(mesh,group) {
  for(let item=mesh;item;item=item.parent)if(item===group)return true;
  return false;
}

function allowedLip(sweep,bounds,triangle,route,mesh,portalGroups) {
  if(sweep.axis!=='y'||sweep.trimmed.intersectsTriangle(triangle))return false;
  return route.stops.some((stop,i)=>{
    if(Math.abs(stop.x-sweep.a.x)>tolerance||Math.abs(stop.z-sweep.a.z)>tolerance)return false;
    if(bounds.min.z < stop.z+inset-tolerance)return false;
    // The nominal 1.425 m envelope has 5 mm of reserve at the door face.
    // Allow this reserve to touch only a named landing assembly or a floor
    // edge in the 160 mm sill band. A hit past the 1.420 m face still fails.
    return portalGroups[i]&&inGroup(mesh,portalGroups[i])
      || bounds.min.y>=stop.y-.16-tolerance&&bounds.max.y<=stop.y+.015+tolerance;
  });
}

function scan(root,route,car) {
  const {toCabinAxes,toWorld,sweeps}=route;
  root.updateWorldMatrix(true,true);
  const world=sweeps.map(({bound})=>bound.clone().applyMatrix4(toWorld));
  const triangle=new T.Triangle();
  const boxBounds=new T.Box3();
  const prismBounds=new T.Box3();
  const report=new Map();
  const doors=car?.landings.map(l=>l.doors[0]?.parent)??[];
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh||car&&inGroup(mesh,car.body))return;
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    boxBounds.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    const near=sweeps.filter((_,i)=>world[i].intersectsBox(boxBounds));
    if(!near.length)return;
    const matrix=toCabinAxes.clone().multiply(mesh.matrixWorld);
    const position=geometry.attributes.position.clone().applyMatrix4(matrix);
    const ids=geometry.index?.array;
    const total=ids?.length??position.count;
    const a=triangle.a,b=triangle.b,c=triangle.c;
    const read=(p,i)=>p.fromBufferAttribute(position,ids?ids[i]:i);
    const name=objectName(mesh,root);
    for(let i=0;i<total;i+=3){
      read(a,i);read(b,i+1);read(c,i+2);
      prismBounds.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
      for(const sweep of near){
        if(!sweep.bound.intersectsBox(prismBounds)||!sweep.bound.intersectsTriangle(triangle))continue;
        if(car&&allowedLip(sweep,prismBounds,triangle,route,mesh,doors))continue;
        const key=sweep.name+' / '+name;
        if(!report.has(key))report.set(key,{sweep:sweep.name,mesh:name,triangles:0,
          sample:[a,b,c].map(v=>shown(v.clone().applyMatrix4(toWorld)))});
        report.get(key).triangles++;
      }
    }
  });
  return [...report.values()];
}

function solidProfiles() {
  const nominal=buildCore(materials());
  return ['Upper core pressure shell','Angular lower shoulder and neck',
    'Fusion reactor saucer and dish','Exhaust nozzle body'].map(name=>{
    const {points,segments}=nominal.getObjectByName(name).geometry.parameters;
    return {points,facet:Math.cos(Math.PI/segments)};
  });
}

function enclosingRadius(y,profiles) {
  let max=0;
  for(const {points,facet} of profiles){
    for(let i=1;i<points.length;i++){
      const a=points[i-1], b=points[i];
      if(y<Math.min(a.y,b.y)-tolerance||y>Math.max(a.y,b.y)+tolerance)continue;
      const r=Math.abs(b.y-a.y)<tolerance?Math.max(a.x,b.x)
        :T.MathUtils.lerp(a.x,b.x,T.MathUtils.clamp((y-a.y)/(b.y-a.y),0,1));
      max=Math.max(max,r*facet);
    }
  }
  return max;
}

function checkContainment(route,profiles) {
  for(const sweep of route.sweeps){
    const {min,max}=sweep.bound;
    const corners=[V(min.x,0,min.z),V(min.x,0,max.z),V(max.x,0,min.z),V(max.x,0,max.z)];
    const needed=Math.max(...corners.map(v=>Math.hypot(v.x,v.z)));
    const steps=Math.ceil((max.y-min.y)/0.25);
    for(let i=0;i<=steps;i++){
      const y=T.MathUtils.lerp(min.y,max.y,i/steps);
      assert.ok(enclosingRadius(y,profiles)>=needed,
        route.line.name+' leaves the nominal core on '+sweep.name+' at station Y '+y.toFixed(3));
    }
  }
}

function assertClear(line,kind,report) {
  const faces=report.reduce((count,entry)=>count+entry.triangles,0);
  assert.equal(faces,0,line.name+' intersects '+faces+' '+kind+' triangles on its continuous path'
    +'\n'+report.slice(0,12).map(entry=>JSON.stringify(entry)).join('\n'));
}

const routes=serviceLines.map(itinerary);
const lifts=[...housingLines,...midLines].map(itinerary);

test('the five Habitat and five Mid-Core floors clear each vertical shaft throughout the full cabin stroke',()=>{
  const geo=interior(),model=station();
  assert.equal(lifts.length,9);
  for(const route of lifts){
    const car=[...geo.network.housing.cars,...geo.network.midcore.cars].find(item=>item.line===route.line);
    assert.ok(car,route.line.name);
    assertClear(route.line,'hull',scan(model,route));
    assertClear(route.line,'inside',scan(geo.root,route,car));
  }
});

test('Lift C clears the hull and every landing over its full continuous stroke',()=>{
  const route=itinerary(crownLine),geo=interior();
  const car=geo.network.upper.car;
  assert.equal(car.line,crownLine);
  assert.equal(car.landings.length,crownLine.stops.length);
  const shell=scan(station(),route),inside=scan(geo.root,route,car);
  assertClear(crownLine,'hull and interior',[
    ...shell.map(hit=>({...hit,region:'hull'})),...inside.map(hit=>({...hit,region:'interior'}))
  ]);
});

test('both service routes remain inside the nominal core as whole cabins', () => {
  assert.equal(routes.length,2);
  assert.deepEqual(routes.map(r=>r.line.theta).sort((a,b)=>a-b),[90,270]);
  const profiles=solidProfiles();
  for(const route of routes)checkContainment(route,profiles);
});

test('both service cabin sweeps clear the actual hull triangles', () => {
  const model=station();
  for(const route of routes)assertClear(route.line,'hull',scan(model,route));
});

test('installed service cabins clear the internal floors and landing hardware', () => {
  const geo=interior();
  const cars=geo.network?.services;
  assert.ok(Array.isArray(cars),'The interior has not exposed its two service cars on geo.network.services');
  assert.equal(cars.length,2);
  for(const route of routes){
    const {line}=route;
    const car=cars.find(item=>item.line.id===line.id);
    assert.ok(car?.body,'Missing '+line.name+' car');
    assert.equal(car.landings.length,line.stops.length);
    car.draw(line.stops[0].center,0,0,null);
    geo.root.updateWorldMatrix(true,true);
    const inverse=car.body.matrixWorld.clone().invert();
    const measured=new T.Box3();
    const worldVertex=V();
    car.body.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const transform=inverse.clone().multiply(mesh.matrixWorld);
      const attr=mesh.geometry.attributes.position;
      for(let i=0;i<attr.count;i++)measured.expandByPoint(worldVertex.fromBufferAttribute(attr,i).applyMatrix4(transform));
    });
    assert.ok(!measured.isEmpty(),line.name+' lacks physical cabin geometry');
    assert.ok(box.clone().expandByScalar(tolerance).containsBox(measured),
      line.name+' closed car exceeds its swept envelope: '+JSON.stringify([shown(measured.min),shown(measured.max)]));
    assertClear(line,'interior',scan(geo.root,route,car));
    for(const stop of line.stops){
      assert.ok(geo.walls[stop.level]?.length,'Missing walkable collision walls at '+stop.name);
      const [x,z]=locate(stop.world,0,2.45);
      const ray=new T.Raycaster(V(x,stop.world.y+deck+1,z),V(0,-1,0),.01,1.12);
      const floor=ray.intersectObject(geo.root,true).find(hit=>Math.abs(hit.point.y-stop.world.y-deck)<.10);
      assert.ok(floor,'Landing '+stop.name+' has no physical floor after the threshold');
    }
  }
});

test('the four original engineering shells fit their centered architectural envelopes', () => {
  const names='metal charcoal trim cream bronze brass ink rust wall deck teal amber red glassDark tile luminous'.split(' ');
  const palette=Object.fromEntries(names.map(name=>[name,new T.MeshStandardMaterial({name})]));
  const items=[
    [chamber,'y',30.17,25.90,22000],[bulkTank,'x',30.17,9.44,22000],
    [surgeTank,'y',20.72,6.09,22000],[processor,'y',45.11,15.54,Infinity],
  ];
  for(const [build,axis,length,diameter,limit] of items){
    const model=build(palette), side=axes.filter(k=>k!==axis);
    model.updateWorldMatrix(true,true);
    const bounds=new T.Box3();
    const point=V(),a=V(),b=V(),c=V();
    let max=0,tri=0;
    for(const mesh of model.children){
      assert.ok(mesh.isMesh&&mesh.material.name,build.name+' must be one batched part');
      const {position,normal}=mesh.geometry.attributes;
      const k=mesh.geometry.index.array;
      assert.ok(normal.array.every(Number.isFinite));
      tri+=k.length/3;
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
        assert.ok(axes.every(a=>Number.isFinite(point[a])));
        max=Math.max(max,Math.hypot(point[side[0]],point[side[1]]));
        bounds.expandByPoint(point);
      }
      for(let i=0;i<k.length;i+=3){
        a.fromBufferAttribute(position,k[i]);
        b.fromBufferAttribute(position,k[i+1]).sub(a);
        c.fromBufferAttribute(position,k[i+2]).sub(a);
        assert.ok(b.cross(c).lengthSq()>1e-12,build.name+' includes a degenerate face');
      }
    }
    assert.ok(bounds.getCenter(V()).length()<tolerance,build.name+' is not centered');
    assert.ok(Math.abs(bounds.max[axis]-length/2)<tolerance&&Math.abs(bounds.min[axis]+length/2)<tolerance);
    assert.ok(Math.abs(max-diameter/2)<tolerance,build.name+' over- or undershoots its radial bounds');
    assert.ok(tri>0&&tri<limit);
  }
});
